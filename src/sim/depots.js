// (0.18.0) Where the buses and the trucks stand: a few kerbside places round the city, each with its vehicle, to walk up to and
// drive away as any car (taking one is a theft). Placed on the nearest wide enough street when he comes near, out of his sight
// (or behind the loading cover); once taken, another stands there again after he is far away. Called twice a second.
import { world, standing, heightAt, nearestRoad, streetHeading, onStreet, insideBuilding } from '../world/world.js';
import { BUS } from '../world/car.js';
import { TRUCK_PAINTS } from '../world/truck.js';

// [style, x, z, paint]
export const depots = [
    ['bus', -815, -230, BUS], ['truck', -560, -735, TRUCK_PAINTS[0]], ['tipper', -1100, 1780, TRUCK_PAINTS[4]],
    ['bus', -640, 3270, BUS], ['truck', 200, -420, TRUCK_PAINTS[2]], ['bus', 2930, 730, BUS],
    ['tipper', 2900, 3540, TRUCK_PAINTS[4]], ['truck', -7860, 7425, TRUCK_PAINTS[1]], ['truck', -9385, 6980, TRUCK_PAINTS[3]], ['bus', -4495, 2680, BUS]
].map((a) => ({ style: a[0], x: a[1], z: a[2], c: a[3], rec: null, spot: null }));

const T = new Float32Array(3);
// the street's width each side of its middle, along (sx, sz)
function edge(x, z, sx, sz) { let o = 0; while (o < 14 && onStreet(x + sx * o, z + sz * o, 0)) o += 0.25; return o; }
// a kerbside place near (x, z) wide enough for it: [x, z, heading] or null
export function findSpot(x0, z0) {
    let fallback = null;
    for (let ring = 0; ring < 6; ring++) for (let a = 0; a < (ring ? 8 : 1); a++) {
        let x = x0 + Math.cos(a * 0.785) * ring * 28, z = z0 + Math.sin(a * 0.785) * ring * 28;
        if (!nearestRoad(x, z, T)) continue;
        x = T[0]; z = T[2];
        const h = streetHeading(x, z), rx = -Math.cos(h), rz = Math.sin(h), fx = Math.sin(h), fz = Math.cos(h);   // (right of the way it faces)
        const right = edge(x, z, rx, rz), left = edge(x, z, -rx, -rz);
        if (right + left < 6.2) continue;
        const o = Math.max(0, right - 1.45), px = x + rx * o, pz = z + rz * o;
        let clear = true;
        for (let k = -6; k <= 6 && clear; k += 3) {                     // its whole length on the street, no wall in it
            const qx = px + fx * k, qz = pz + fz * k;
            if (insideBuilding(qx, heightAt(qx, qz) + 1, qz) || !onStreet(qx, qz, 0.8)) clear = false;
        }
        if (clear) return [px, pz, h];
        if (!fallback && right + left > 9) fallback = [x, z, h];
    }
    return fallback;
}
export function depotStep(px, pz, seen, covered) {
    const C = world.cars; if (!C) return;
    for (let i = 0; i < depots.length; i++) {
        const D = depots[i], dx = D.x - px, dz = D.z - pz, d2 = dx * dx + dz * dz;
        if (D.rec) {
            if (d2 > 350 * 350 && C.left.indexOf(D.rec) < 0) D.rec = null;      // (taken: another one in time)
            continue;
        }
        if (d2 > 240 * 240) continue;
        const t = world.tiles.get(Math.floor((D.x - world.bx) / world.T) * 1000 + Math.floor((D.z - world.bz) / world.T)); if (!t || t.st !== 4) continue;   // (its buildings loaded)
        if (!D.spot) { if (D.wait > 0) { D.wait--; continue; } D.spot = findSpot(D.x, D.z); if (!D.spot) { D.fails = Math.min(6, (D.fails || 0) + 1); D.wait = 1 << D.fails; } else D.fails = 0; }   // (0.47.0: a failed search tried again after 1, 2, 4 ... 32 s, not twice a second)
        const s = D.spot; if (!s) continue;
        const ex = s[0] - px, ez = s[1] - pz, e2 = ex * ex + ez * ez, y = heightAt(s[0], s[1]);
        if (e2 < 144 || (!covered && e2 < 150 * 150 && seen(s[0], y, s[1]))) continue;
        D.rec = standing({ style: D.style, si: C.styles.indexOf(D.style), kvx: 0, kvz: 0, kw: 0, x: s[0], y, z: s[1], h: s[2], c: D.c, lights: 0, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0, fixed: true, depot: true, v: 0 });
        C.left.push(D.rec);
    }
}
