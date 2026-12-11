// (0.39.0, owner 2026-12-09: "drone activities: for the quadcopter a training mode with goals where to go, squares and circles,
// in a park, real parks, glowing, with stunts and a nice circuit; for the plane drone glowing goals too, but in the street;
// interesting and very well designed, not random places") Training circuits for his drones:
//  - quadcopter: four real Tangier parks (OpenStreetMap's outlines: Jardins de la Mendoubia, the Parc Municipal, Parc Villa Harris,
//    Riad Tétouan). Each a layout drawn by hand on the park's own frame (scaled to its size): a figure of eight with a dive and a
//    pass under the middle, a spiral tower climbed gate by gate then dropped through a flat ring, a slalom of low gates;
//  - plane: three street courses over real avenues (the Corniche's Avenue Mohammed VI, Belgique - Place de France - Pasteur,
//    Moulay Youssef): gates over the street's line (the GPS's way between the course's points), high and low in turn, a low
//    pass, wider gates (the plane cannot stop).
// The start gate glows gold whenever his drone of that kind is up within 300 m; flying through it starts the clock; the next gate
// glows cyan, the one after dim, passed ones go out. Gates are crossed through their plane within their shape (circle: radius;
// square: half side; flat rings: crossed downwards). Medals by time (gold / silver / bronze from the course's length), paid once
// each (a better medal pays the difference), the best time kept (jobs.best, saved). Nothing allocated per step.
import { findRoute } from './route.js';
import { heightAt, groundAt, insideBuilding } from '../world/world.js';
import { rc } from './rc.js';

// park: centre, half sizes (m), the layout; course: waypoints (game frame)
export const CIRCUITS = [
    { id: 'dq_mendoubia', k: 0, name: 'Jardins de la Mendoubia', ar: 'حدائق المندوبية', x: -240, z: -488, sx: 150, sz: 72, lay: 0 },
    { id: 'dq_municipal', k: 0, name: 'Parc Municipal', ar: 'حديقة البلدية', x: 56, z: 1781, sx: 170, sz: 100, lay: 1 },
    { id: 'dq_harris', k: 0, name: 'Parc Villa Harris', ar: 'حديقة فيلا هاريس', x: 4204, z: -133, sx: 170, sz: 180, lay: 2 },
    { id: 'dq_tetouan', k: 0, name: 'Riad Tétouan', ar: 'رياض تطوان', x: 1028, z: 1110, sx: 165, sz: 120, lay: 0 },
    { id: 'dp_corniche', k: 1, name: 'Avenue Mohammed VI', ar: 'شارع محمد السادس', w: [[900, 190], [1250, 330], [1560, 430]] },
    { id: 'dp_centre', k: 1, name: 'Belgique – Pasteur', ar: 'بلجيكا – باستور', w: [[-350, -45], [-110, -18], [260, 125]] },
    { id: 'dp_youssef', k: 1, name: 'Boulevard Moulay Youssef', ar: 'شارع مولاي يوسف', w: [[-150, 1040], [160, 1120], [470, 1160]] }
];
// (0.39.3) where a circuit shows on the maps: a park's middle, a street course's first point (its start)
for (const C of CIRCUITS) { C.mx = C.w ? C.w[0][0] : C.x; C.mz = C.w ? C.w[0][1] : C.z; }
// layouts: [x, y, z, shape (0 circle, 1 square, 2 flat ring), size (m)] with x, z in half sizes from the park's middle
const LAYOUTS = [
    [[-0.75, 3, -0.45, 0, 4.5], [-0.3, 5, -0.2, 1, 4], [0.25, 8, 0.25, 0, 4], [0.7, 13, 0.4, 1, 3.5], [0.85, 9, -0.1, 0, 3.5],   // the figure of eight:
     [0.5, 3, -0.45, 1, 3.5], [0.0, 2.2, 0.0, 0, 3], [-0.5, 6, 0.45, 1, 3.5], [-0.85, 11, 0.1, 0, 4], [-0.65, 3.5, -0.4, 1, 5]],  // climb, dive, under the middle
    [[-0.7, 3, 0, 1, 4.5], [-0.45, 4, -0.45, 0, 4], [0.05, 6.5, -0.55, 0, 4], [0.5, 9, -0.35, 0, 4], [0.55, 12, 0.15, 0, 4],      // the spiral tower:
     [0.1, 15, 0.5, 0, 4], [-0.35, 18, 0.25, 0, 4], [-0.1, 13, -0.05, 2, 5], [0.3, 2.5, 0.05, 1, 3.5], [0.75, 4, 0.3, 0, 4.5]],     // round and up, down a flat ring
    [[-0.8, 2.5, -0.6, 1, 4.5], [-0.5, 2.5, -0.25, 1, 3.2], [-0.2, 2.5, -0.55, 1, 3.2], [0.1, 2.5, -0.2, 1, 3.2], [0.4, 2.5, -0.55, 1, 3.2],   // the slalom,
     [0.75, 7, -0.2, 0, 4], [0.6, 14, 0.4, 0, 4], [0.1, 10, 0.75, 2, 5], [-0.4, 4, 0.5, 0, 3.5], [-0.75, 2.5, 0.1, 0, 4.5]]      // a high turn, a drop
];
const PLANE_H = [14, 20, 11, 24, 8, 18, 13, 22, 10, 16];          // the street course's heights in turn (8: the low pass)
export const MAXG = 24;
export const circ = { on: false, C: null, n: 0, i: 0, t: 0, near: null, ver: 0, msg: '', msgT: 0, medal: 0, pay: 0, best: 0, last: 0,
    gx: new Float32Array(MAXG), gy: new Float32Array(MAXG), gz: new Float32Array(MAXG), gh: new Float32Array(MAXG), gs: new Float32Array(MAXG), gk: new Uint8Array(MAXG), len: 0 };
const R = new Float32Array(1024), PREV = new Float32Array(3);
const MEDAL_PAY = [[0, 900, 1600, 2600], [0, 1200, 2100, 3400]];

// the gates of a circuit into circ.g* (once, when it is shown)
function build(C) {
    let n = 0;
    if (C.k === 0) {
        const L = LAYOUTS[C.lay];
        for (let i = 0; i < L.length; i++) {
            const a = L[i], x = C.x + a[0] * C.sx * 0.78, z = C.z + a[2] * C.sz * 0.78;
            circ.gx[n] = x; circ.gz[n] = z; circ.gy[n] = groundAt(x, z) + a[1]; circ.gk[n] = a[3]; circ.gs[n] = a[4]; n++;
        }
    } else {
        // the street's line between the course's points, a gate every ~75 m
        let acc = 60;
        for (let w = 0; w + 1 < C.w.length && n < MAXG; w++) {
            const m = findRoute(C.w[w][0], C.w[w][1], C.w[w + 1][0], C.w[w + 1][1], R, 512, false);
            for (let i = 1; i < m && n < MAXG; i++) {
                acc += Math.hypot(R[i * 2] - R[i * 2 - 2], R[i * 2 + 1] - R[i * 2 - 1]);
                if (acc < 75 && !(w === C.w.length - 2 && i === m - 1)) continue;
                acc = 0;
                const x = R[i * 2], z = R[i * 2 + 1]; let y = heightAt(x, z) + PLANE_H[n % PLANE_H.length];
                for (let k = 0; k < 6 && insideBuilding(x, y, z); k++) y += 5;   // (never inside a building)
                circ.gx[n] = x; circ.gz[n] = z; circ.gy[n] = y; circ.gk[n] = n % 3 === 2 ? 1 : 0; circ.gs[n] = 9.5; n++;
            }
        }
    }
    // each gate faces the way from the one before to the one after
    for (let i = 0; i < n; i++) {
        const a = i ? i - 1 : 0, b = i < n - 1 ? i + 1 : n - 1;
        circ.gh[i] = Math.atan2(circ.gx[b] - circ.gx[a], circ.gz[b] - circ.gz[a]);
    }
    let len = 0; for (let i = 1; i < n; i++) len += Math.hypot(circ.gx[i] - circ.gx[i - 1], circ.gy[i] - circ.gy[i - 1], circ.gz[i] - circ.gz[i - 1]);
    circ.n = n; circ.len = len; circ.C = C; circ.ver++;
}
// the medal times: gold, silver, bronze (s)
export function parOf(C) { const v = C.k ? 15 : 7.5, g = circ.C === C ? circ.len / v + circ.n * (C.k ? 0.4 : 1.1) : 0; return [g, g * 1.25, g * 1.55]; }
function parBronze(C) { const v = C.k ? 15 : 7.5, g = circ.C === C ? circ.len / v + circ.n * (C.k ? 0.4 : 1.1) : 0; return g * 1.55; }   // (0.47.0: parOf's bronze, no new list each step)
function crossed(i, x, y, z) {                                     // through gate i from the last step to now?
    const gx = circ.gx[i], gy = circ.gy[i], gz = circ.gz[i], r = circ.gs[i] * 0.5;
    if (circ.gk[i] === 2) {                                        // a flat ring: down through its level within its radius
        if (!(PREV[1] > gy && y <= gy)) return false;
        return (x - gx) * (x - gx) + (z - gz) * (z - gz) < r * r;
    }
    const fx = Math.sin(circ.gh[i]), fz = Math.cos(circ.gh[i]);
    const d0 = (PREV[0] - gx) * fx + (PREV[2] - gz) * fz, d1 = (x - gx) * fx + (z - gz) * fz;
    if (!(d0 < 0 && d1 >= 0)) return false;
    const k = d0 / (d0 - d1), px = PREV[0] + (x - PREV[0]) * k, py = PREV[1] + (y - PREV[1]) * k, pz = PREV[2] + (z - PREV[2]) * k;
    const sx = (px - gx) * fz - (pz - gz) * fx, sy = py - gy;      // across the gate, up it
    return circ.gk[i] === 1 ? Math.abs(sx) < r && Math.abs(sy) < r : sx * sx + sy * sy < r * r;
}
// each step with a drone up (best: jobs.best; pay(n): money paid): which circuit is shown, the clock, the gates passed
export function circuitStep(dt, best, pay) {
    if (circ.msgT > 0) circ.msgT -= dt;
    if (!rc.on || rc.kind > 1) { if (circ.on) { circ.on = false; circ.msg = 'dc_lost'; circ.msgT = 3; circ.ver++; } if (circ.C && !rc.on) { circ.C = null; circ.n = 0; circ.ver++; } return; }
    const o = rc.o, x = o.x, y = o.y, z = o.z;
    if (!circ.on) {                                                // the nearest circuit of this drone within 300 m: shown, its start waiting
        let bc = null, bd = 300 * 300;
        for (const C of CIRCUITS) {
            if (C.k !== rc.kind) continue;
            const cx = C.k ? C.w[0][0] : C.x, cz = C.k ? C.w[0][1] : C.z, d = (cx - x) * (cx - x) + (cz - z) * (cz - z);
            if (d < bd) { bd = d; bc = C; }
        }
        if (bc !== circ.C) { if (bc) build(bc); else { circ.C = null; circ.n = 0; circ.ver++; } }
        if (circ.C && circ.n > 1 && crossed(0, x, y, z)) { circ.on = true; circ.i = 1; circ.t = 0; circ.ver++; circ.msg = 'dc_go'; circ.msgT = 2; }
    } else {
        circ.t += dt;
        if (crossed(circ.i, x, y, z)) {
            circ.i++; circ.ver++;
            if (circ.i >= circ.n) finish(best, pay);
        }
        if (circ.on && circ.t > parBronze(circ.C) * 2.5) { circ.on = false; circ.msg = 'dc_slow'; circ.msgT = 3; circ.ver++; }
    }
    PREV[0] = x; PREV[1] = y; PREV[2] = z;
}
function finish(best, pay) {
    const C = circ.C, t = circ.t, P = parOf(C), medal = t <= P[0] ? 3 : t <= P[1] ? 2 : t <= P[2] ? 1 : 0;
    const id = C.id, prevM = best[id + '_m'] | 0;
    circ.on = false; circ.last = t; circ.medal = medal; circ.pay = 0;
    if (!best[id] || t < best[id]) best[id] = Math.round(t * 10) / 10;
    if (medal > prevM) { circ.pay = MEDAL_PAY[C.k][medal] - MEDAL_PAY[C.k][prevM]; best[id + '_m'] = medal; pay(circ.pay, id); }
    circ.best = best[id]; circ.msg = medal ? 'dc_medal' : 'dc_done'; circ.msgT = 6; circ.ver++;
}
export function circuitText(t) {                                   // the objective line while flying one
    if (!circ.C) return '';
    if (!circ.on) return t.dc_start.replace('%s', circ.C.name);
    return t.dc_gate.replace('%n', circ.i + ' / ' + (circ.n - 1));
}
