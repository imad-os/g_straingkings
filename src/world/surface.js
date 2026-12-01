// The street surface (Phase 3 0.6.1, found by the city bot): one function for the height of the ground the car drives on and
// the asphalt is drawn on. The game (src/world/world.js heightAt) and the city's builder (tools/build-city.mjs: the asphalt,
// pavements, lawns and squares, the props on them) both call it, with the same data: the streets' simplified centre lines as
// roads.bin carries them, and the junctions with their heights. So what is drawn is what is driven.
//  - inside a junction's circle: its own height, on the plane of its streets (0.10.10; flat before); over a 6 m rim around it the street's height takes over smoothly
//    (before: a hard edge, a step at every junction, and the car followed the nearest street across the drawn plaza)
//  - along a street: its centre line's height where the point is nearest; where another street is within 3 m of its edge at
//    nearly the same height (merging, meeting), the two are blended by how far each is (before: the nearest street alone,
//    a step where the nearest one changed)
// Plain ES module (no browser, no allocation per call): imported by the game and by Node.
export const SC = 32, RIM = 6;
// the grids: segments in SC m cells (ax, ay, az, bx, by, bz, half width, street id: 8 numbers each), junctions in the cells
// their circle and rim reach (x, z, r, y, gradient x, gradient z: 6 numbers each). streets: [{ p: [x, y, z, ...], hw }], juncs: [x, z, r, y, ...]
export function surfaceGrid(streets, juncs) {
    const seg = new Map(), jun = new Map();
    for (let id = 0; id < streets.length; id++) {
        const p = streets[id].p, hw = streets[id].hw;
        for (let k = 3; k < p.length; k += 3) {
            const ax = p[k - 3], az = p[k - 1], bx = p[k], bz = p[k + 2], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 8));
            let last = -1e9;
            for (let s = 0; s <= n; s++) {
                const key = Math.floor((ax + (bx - ax) * s / n) / SC) * 8192 + Math.floor((az + (bz - az) * s / n) / SC);
                if (key === last) continue; last = key;
                let a = seg.get(key); if (!a) seg.set(key, a = []);
                if (a.length >= 8 && a[a.length - 1] === id && a[a.length - 8] === ax && a[a.length - 6] === az) continue;
                a.push(ax, p[k - 2], az, bx, p[k + 1], bz, hw, id);
            }
        }
    }
    // 0.10.10 (the drive bot: cars flew off the junctions of steep streets): a junction's disc is no longer flat but the plane
    // its own streets lie in near it (least squares through its height at the middle, gradient at most 30 %), so on a hill
    // the rim no longer has to climb the whole difference (11 % street, 10 m disc: 1.8 m in 6 m before)
    const ids = [];
    for (let k = 0; k < juncs.length; k += 4) {
        const x = juncs[k], z = juncs[k + 1], jr = juncs[k + 2], jy = juncs[k + 3], r = jr + RIM;
        let gx = 0, gz = 0;
        if (jr > 0) {
            ids.length = 0;                                       // its streets: those with a segment through or ending at its disc
            let sxx = 0, sxz = 0, szz = 0, sxy = 0, szy = 0, n = 0;
            for (let pass = 0; pass < 2; pass++) for (let a = Math.floor((x - r - 8) / SC); a <= Math.floor((x + r + 8) / SC); a++) for (let b = Math.floor((z - r - 8) / SC); b <= Math.floor((z + r + 8) / SC); b++) {
                const l = seg.get(a * 8192 + b); if (!l) continue;
                for (let q = 0; q < l.length; q += 8) {
                    const ax = l[q], az = l[q + 2], dx = l[q + 3] - ax, dz = l[q + 5] - az, l2 = dx * dx + dz * dz || 1e-9, id = l[q + 7];
                    if (pass === 0) {
                        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), ex = ax + dx * t - x, ez = az + dz * t - z;
                        if (ex * ex + ez * ez < (jr + 1) * (jr + 1) && ids.indexOf(id) < 0) ids.push(id);
                        continue;
                    }
                    if (ids.indexOf(id) < 0) continue;
                    const L = Math.sqrt(l2), m = Math.max(1, Math.ceil(L / 2));
                    for (let s = 0; s <= m; s++) {
                        const px = ax + dx * s / m - x, pz = az + dz * s / m - z, d = Math.sqrt(px * px + pz * pz);
                        if (d < jr || d > r + 6) continue;
                        const py = l[q + 1] + (l[q + 4] - l[q + 1]) * s / m - jy;
                        sxx += px * px; sxz += px * pz; szz += pz * pz; sxy += px * py; szy += pz * py; n++;
                    }
                }
            }
            const det = sxx * szz - sxz * sxz;
            if (n >= 3 && det > 1e-6 * (sxx + szz) * (sxx + szz)) { gx = (sxy * szz - szy * sxz) / det; gz = (szy * sxx - sxy * sxz) / det; }
            else if (n >= 2 && sxx + szz > 1e-6) { const g = (sxy + szy) / (sxx + szz); gx = g * sxx / (sxx + szz); gz = g * szz / (sxx + szz); }   // (one straight street: along it)
            const gl = Math.sqrt(gx * gx + gz * gz); if (gl > 0.3) { gx *= 0.3 / gl; gz *= 0.3 / gl; }
        }
        for (let a = Math.floor((x - r) / SC); a <= Math.floor((x + r) / SC); a++) for (let b = Math.floor((z - r) / SC); b <= Math.floor((z + r) / SC); b++) {
            const key = a * 8192 + b; let l = jun.get(key); if (!l) jun.set(key, l = []); l.push(x, z, jr, jy, gx, gz);
        }
    }
    return { seg, jun };
}
// io: [x, z] in, [., ., height, how far the nearest street's centre line is] out (a typed array: no number boxed per call);
// false: no street within reach (one cell around: the caller takes the terrain)
export function surfaceAt(G, io) {
    const x = io[0], z = io[1], ci = Math.floor(x / SC), cj = Math.floor(z / SC);
    let dA = 1e18, yA = 0, hA = 0, iA = -1, dB = 1e18, yB = 0, hB = 0, iB = -1;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const l = G.seg.get((ci + a) * 8192 + cj + b); if (!l) continue;
        for (let k = 0; k < l.length; k += 8) {
            const ax = l[k], az = l[k + 2], dx = l[k + 3] - ax, dz = l[k + 5] - az, l2 = dx * dx + dz * dz || 1e-9;
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * t - x, pz = az + dz * t - z, d = px * px + pz * pz;
            const id = l[k + 7];
            if (d < dA) {
                if (id !== iA) { dB = dA; yB = yA; hB = hA; iB = iA; }      // the best so far was another street: it is second now
                dA = d; yA = l[k + 1] + (l[k + 4] - l[k + 1]) * t; hA = l[k + 6]; iA = id;
            } else if (d < dB && id !== iA) { dB = d; yB = l[k + 1] + (l[k + 4] - l[k + 1]) * t; hB = l[k + 6]; iB = id; }
        }
    }
    if (iA < 0) return false;
    const da = Math.sqrt(dA); let y = yA;
    if (iB >= 0) {                                                // two streets meeting or merging here: both, by distance
        const db = Math.sqrt(dB);
        if (db < hB + 3 && Math.abs(yB - yA) < 1.5) {
            const ea = Math.max(0, da - hA) + 0.6, eb = Math.max(0, db - hB) + 0.6, wa = 1 / (ea * ea), wb = 1 / (eb * eb);
            y = (yA * wa + yB * wb) / (wa + wb);
        }
    }
    const J = G.jun.get(ci * 8192 + cj);                          // a junction: flat inside, the rim eases into the street
    if (J) {
        let bj = 1e18, jy = 0, jr = 0;
        for (let k = 0; k < J.length; k += 6) { const ex = J[k] - x, ez = J[k + 1] - z, d = ex * ex + ez * ez; if (d < bj) { bj = d; jr = J[k + 2]; jy = J[k + 3] + J[k + 4] * (x - J[k]) + J[k + 5] * (z - J[k + 1]); } }   // (its plane, 0.10.10)
        const d = Math.sqrt(bj);
        if (d < jr) y = jy;
        else if (d < jr + RIM) { const s = (d - jr) / RIM, w = s * s * (3 - 2 * s); y = jy + (y - jy) * w; }
    }
    io[2] = y; io[3] = da;
    return true;
}
