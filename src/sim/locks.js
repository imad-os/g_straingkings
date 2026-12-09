// (0.34.0, owner: "when I steal a car it needs some hardship, not every car that easy: the app we already have plus stick
// movements; some unlocked, some need hacking and unlocking, some hard to take")
// 0.38.0 (owner: "modern cars with electronic unlocking only, and traditional ones with the lock picks"): how a vehicle is secured:
//   0 open
//   1 traditional key lock: PICK it (2-4 pins, `pinsOf`)
//   2 modern electronic lock: HACK it with WAiNK (arrow codes); the doors open when the code is through, no pick
//   3 modern, hardened electronic lock: the same, one more code and less time
// The same car always has the same lock (from its model, paint and, parked, its place). Never his own, one he left, a
// mission's, a depot's or a police car. No allocation.
import { STYLES } from './enter.js';                 // (the vehicles' names by their si)

export const locks = { on: true };
// by style: the share (%) left open, the share (%) of its locked ones that are MODERN (electronic), and the share (%) of those
// that are hardened. Old diesels, the petit taxi, the lorries and the two-wheelers have key locks only.
const BY = { hatch: [55, 30, 20], taxi: [50, 0, 0], sedan: [30, 100, 25], van: [35, 20, 15], pickup: [20, 50, 25], suv: [10, 100, 45],
    truck: [30, 0, 0], tipper: [30, 0, 0], scooter: [45, 0, 0], moto: [20, 0, 0], c3: [40, 100, 15], tesla: [0, 100, 100] };   // (0.39.0: the Tesla: never open, always electronic and hardened)
// c: the vehicle; traffic: it is driving (no place of its own); free: his, left, a mission's or a police car
function hashOf(c, traffic) {
    let h = c.si * 7919 + (c.c ? Math.round(c.c[0] * 97) * 131 + Math.round(c.c[1] * 89) * 17 + Math.round(c.c[2] * 83) : 0);
    if (!traffic) h += Math.round(c.x) * 3571 + Math.round(c.z) * 2203;
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); h ^= h >>> 15; h = Math.imul(h, 0x27d4eb2d); return (h ^ (h >>> 16)) >>> 0;
}
export function lockOf(c, traffic, free) {
    if (!locks.on || !c || free || c.picked || c.own || c.mission || (c.fixed && !c.tesla) || c.depot) return 0;
    if (c.tesla) return 3;                                          // (0.39.0: the Tesla: always the hardened electronic lock)
    const T = BY[STYLES[c.si]]; if (!T) return 0;
    const h = hashOf(c, traffic);
    if (h % 100 < T[0]) return 0;
    if (((h >>> 8) % 100) >= T[1]) return 1;                       // an old car: a key lock
    return ((h >>> 16) % 100) < T[2] ? 3 : 2;                      // a modern one: electronic, sometimes hardened
}
// how many pins a traditional lock has (2-4: the pick's levels); the same car always the same
export function pinsOf(c, traffic) { return c ? 2 + (hashOf(c, traffic) >>> 24) % 3 : 2; }
// true for the locks that are hacked, not picked
export function electronic(L) { return L >= 2; }
