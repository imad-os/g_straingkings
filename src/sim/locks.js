// (0.34.0, owner: "when I steal a car it needs some hardship, not every car that easy: the app we already have plus stick
// movements; some unlocked, some need hacking and unlocking, some hard to take") How a vehicle is secured:
// 0 open, 1 locked (pick it), 2 immobiliser (hack it with WAiNK, then pick), 3 high security (the same, harder).
// The same car always has the same lock (from its model, paint and, parked, its place). Never his own, one he left, a
// mission's, a depot's or a police car. No allocation.
import { STYLES } from './enter.js';                 // (the vehicles' names by their si)

export const locks = { on: true };
// by style: the share (%) open, up to locked, up to immobiliser; the rest high security
const BY = { hatch: [55, 90, 100], taxi: [50, 95, 100], sedan: [30, 75, 97], van: [35, 80, 100], pickup: [20, 60, 92], suv: [10, 45, 85],
    truck: [30, 70, 100], tipper: [30, 70, 100], scooter: [45, 100, 100], moto: [20, 70, 100], c3: [40, 80, 100] };
// c: the vehicle; traffic: it is driving (no place of its own); free: his, left, a mission's or a police car
export function lockOf(c, traffic, free) {
    if (!locks.on || !c || free || c.picked || c.own || c.mission || c.fixed || c.depot) return 0;
    const T = BY[STYLES[c.si]]; if (!T) return 0;
    let h = c.si * 7919 + (c.c ? Math.round(c.c[0] * 97) * 131 + Math.round(c.c[1] * 89) * 17 + Math.round(c.c[2] * 83) : 0);
    if (!traffic) h += Math.round(c.x) * 3571 + Math.round(c.z) * 2203;
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); h = ((h ^ (h >>> 15)) >>> 0) % 100;
    return h < T[0] ? 0 : h < T[1] ? 1 : h < T[2] ? 2 : 3;
}
