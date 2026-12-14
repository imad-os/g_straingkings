// What the phone's WAiNK scanner reads off a vehicle (0.10.1, docs/phone_funcs.md 3): made-up makes and models for the game's
// shapes (every brand fictional), the category, a market value in dirhams, and four ratings (top speed, acceleration,
// handling, durability) worked out from the same numbers the car's physics drives with (src/sim/drive.js specOf). Its
// condition is the vehicle's own (hp), its paint its own. Security (locks, alarm, tracker): Step 2.
import { specOf } from './drive.js';

export const MODELS = {
    hatch: ['Ranel', 'Piko 1.5 dCi', 'compact', 52000], sedan: ['Ranel', 'Sela 1.6', 'saloon', 78000], van: ['Kargo', 'Duo L2', 'van', 69000],
    police: ['Ranel', 'Sela Interceptor', 'police', 0], pickup: ['Hayato', 'Ridge 2.4 D', 'pickup', 128000], suv: ['Hayato', 'Atlas X 2.0 D', 'suv', 165000],
    taxi: ['Ranel', 'Piko 1.5 dCi', 'taxi', 46000], scooter: ['Volta', 'Città 125', 'scooter', 14000], moto: ['Kazan', 'Strada 250', 'moto', 34000], pmoto: ['Kazan', 'Patrol 1250', 'moto', 0],
    bus: ['Ostrava', 'Urbis 12', 'bus', 0], truck: ['Kargo', 'Titan 7.5', 'truck', 260000], tipper: ['Hayato', 'Goliath Tipper', 'tipper', 310000],
    tesla: ['Tesla', 'Model 3 Long Range', 'ev', 520000],   // (0.39.0, owner's request: the one real car brand besides his own C3)
    c3: ['Citroën', 'C3', 'compact', 98000]
};
// ratings 0..10 and their figures: top speed (km/h), 0-100 km/h (s), handling, durability
export function ratings(style, hp, out) {
    const S = specOf(style);
    if (!S) { out.top = 85; out.acc = 30; out.r = [2, 1, 2, 9]; return out; }
    const top = S.top ? S.top * 3.6 : Math.min(205, Math.cbrt(2 * S.power * 1000 * 0.82 / (1.2 * S.cda)) * 3.6 * 0.86);
    const acc = S.top ? 100 / 3.6 / (S.power * 1000 / S.mass * 0.9) * 2.4 : S.mass * 772 / (2 * S.power * 1000 * 0.55);
    const hand = S.mu * (0.6 + S.steer * 0.6) * (1500 / (S.mass + 300));
    const dur = Math.min(10, S.mass / 220) * (0.4 + 0.6 * Math.max(0, Math.min(100, hp)) / 100);
    out.top = Math.round(top); out.acc = Math.round(acc * 10) / 10;
    out.r = [Math.max(1, Math.min(10, Math.round((top - 60) / 15))), Math.max(1, Math.min(10, Math.round(13 - acc * 0.6))), Math.max(1, Math.min(10, Math.round(hand * 9))), Math.max(1, Math.round(dur))];
    return out;
}
// what it is worth now (its condition) and what the export garage pays (only for a car on today's list)
export function valueOf(style, hp) { const M = MODELS[style]; return M ? Math.round(M[3] * (0.35 + 0.65 * Math.max(0, Math.min(100, hp)) / 100) / 100) * 100 : 0; }
