// (0.39.0) The open car parks look used: cars parked in most of their bays (src/world/parkings.js parkSlots), put there out of
// his sight when he comes within 220 m, taken away again past 350 m (a car he takes from one is a stolen car as any other).
// Called twice a second; nothing allocated but the records made then.
import { world, standing, groundAt } from '../world/world.js';
import { PARKS, parkSlots, parkX, parkZ } from '../world/parkings.js';
import { PAINTS, C3_VARS } from '../world/car.js';

const KINDS = ['hatch', 'sedan', 'hatch', 'suv', 'c3', 'sedan', 'pickup', 'van', 'hatch', 'taxi'];
const SLOTS = PARKS.map(parkSlots);
export function parkDecoStep(px, pz, seen, covered) {
    const C = world.cars; if (!C) return;
    for (let i = 0; i < PARKS.length; i++) {
        const P = PARKS[i]; if (P.kind !== 'o') continue;
        const d2 = (P.x - px) * (P.x - px) + (P.z - pz) * (P.z - pz);
        if (P.deco) {
            if (d2 > 350 * 350) { for (const c of P.deco) { const k = C.left.indexOf(c); if (k >= 0) C.left.splice(k, 1); } P.deco = null; }
            continue;
        }
        if (d2 > 220 * 220 || P.y === null) continue;
        if (!covered && seen(P.x, P.y, P.z) && d2 < 160 * 160) continue;   // (never filled before his eyes)
        P.deco = []; let r = (i * 7919 + 17) >>> 0;
        const rnd = () => { r = (r * 1103515245 + 12345) >>> 0; return (r >>> 8) / 16777216; };
        for (const s of SLOTS[i]) {
            if (rnd() > 0.68) continue;
            const st = KINDS[Math.floor(rnd() * KINDS.length)], si = C.styles.indexOf(st); if (si < 0) continue;
            const x = parkX(P, s[0], s[1]), z = parkZ(P, s[0], s[1]), h = P.hd + s[2] + (rnd() - 0.5) * 0.06;
            const col = st === 'c3' ? C3_VARS[Math.floor(rnd() * C3_VARS.length)] : PAINTS[Math.floor(rnd() * PAINTS.length)];
            const c = standing({ style: st, si, kvx: 0, kvz: 0, kw: 0, x, y: groundAt(x, z) + 0.06, z, h, c: col, lights: 0, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0, fixed: true, deco: true });
            C.left.push(c); P.deco.push(c);
        }
    }
}
