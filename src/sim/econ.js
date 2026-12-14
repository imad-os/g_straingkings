// (0.39.0, owner 2026-12-09: "the money system is broken: a business for 3500 DH, a killing job for 3000 DH, not realistic")
// The prices that depend on a vehicle's state, kept in one place: the workshop's repair, the tow truck (dépannage), the papers
// of a car registered at a workshop. Moroccan prices of today: a tow in the city 500-1000 DH, a repair from a hundred dirhams
// (a scratch) to fifty thousand (a car near written off).
const CLASS = { scooter: 0.3, moto: 0.4, hatch: 0.85, taxi: 0.85, c3: 0.95, sedan: 1, police: 1, van: 1.1, pickup: 1.25, suv: 1.35, tesla: 1.6, bus: 2, truck: 1.8, tipper: 1.9, pmoto: 0.8 };
const r50 = (v) => Math.round(v / 50) * 50;
// the repair of a vehicle at this condition (0-100): 50 DH for a scratch, ~4 000 at half, 15 000 for a wreck (a saloon)
// (0.39.1, owner 2026-12-10: "lower the garage services, painting and repair"; was 100 / ~12 500 / 50 000)
export function repairCost(hp, style) {
    const d = Math.max(0, Math.min(1, (100 - hp) / 100)), k = CLASS[style] || 1;
    return r50(Math.max(50, (50 + 14950 * Math.pow(d, 1.8)) * k));
}
// a burnt-out shell rebuilt (after the tow): the body, the wiring, the glass (0.39.1: 25 000 a saloon, was 60 000)
export function rebuildCost(style) { return r50(25000 * (CLASS[style] || 1)); }
// the tow truck from where the vehicle stands to where it is taken (m): 500 DH in the city, up to 1000 far out
export function towCost(d) { return r50(500 + Math.min(500, Math.max(0, d) / 8)); }
// the papers at a workshop (0.39.0 "register car"): the carte grise, the insurance, and for a car taken off the street a
// new identity (its chassis number ground off and stamped again): a share of what the car is worth
export function registerCost(value, stolen) { return r50(2500 + value * (stolen ? 0.18 : 0.03)); }
// thousands spaced: 1 250 000 DH
export function dh(n) { const s = String(Math.max(0, Math.round(n))); let o = ''; for (let i = 0; i < s.length; i++) { if (i && (s.length - i) % 3 === 0) o += ' '; o += s[i]; } return o + ' DH'; }
