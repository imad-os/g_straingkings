// (0.22.1, owner 2026-12-05: "the ambience alone, without music; music can be added sometimes near a building, but not all the
// time nor all buildings") Music heard in the street from a few buildings only: half the cafes and a third of the clothes
// shops (while open), and a house window here and there (09:00-23:30). Each plays in spells of 150 s, four in ten of them, so
// the same door is sometimes silent. The tracks are the places' own recordings (assets/audio/music). Nothing allocated.
import { world } from '../world/world.js';
import { SHOPS } from '../sim/shops.js';
import { isOpen } from '../sim/places.js';

export const SPELL = 150, FADE = 6, SHARE = 40;              // s; % of the spells with music
export const street = { on: false, id: 0, house: false, name: '', muffle: 0, vol: 0, R: 1, x0: 0, z0: 0, x1: 0, z1: 0, gain: 0, all: false };   // all: dev, every spell plays
function mix(a, b) { let v = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35); v ^= v >>> 15; v = Math.imul(v, 0x2c1b3c6d); return (v ^ (v >>> 13)) >>> 0; }
// how loud this source's spell is at time t (0: silent now), faded at both ends
export function spellOf(id, t) {
    const u = t + mix(id, 3) % SPELL, k = Math.floor(u / SPELL), r = u - k * SPELL;
    if (!street.all && mix(id, k + 17) % 100 >= SHARE) return 0;
    return Math.min(1, r / FADE, (SPELL - r) / FADE);
}
export function shopPlays(i) { const S = SHOPS[i]; return !!S.music && ((S.tpl === 'cafe' && mix(i, 7) % 100 < 50) || (S.tpl === 'boutique' && mix(i, 7) % 100 < 30)); }
export function housePlays(L) { return mix(L.k | 0, 11) % 70 === 0; }
let best = 0;
function take(d, id, house, name, muffle, vol, R, x0, z0, x1, z1) {
    if (d >= best) return;
    best = d; street.on = true; street.id = id; street.house = house; street.name = name; street.muffle = muffle; street.vol = vol; street.R = R;
    street.x0 = x0; street.z0 = z0; street.x1 = x1; street.z1 = z1;
}
// which source he is near (looked at about once a second): the one whose share of its reach is the smallest
export function streetPick(x, z, minute, t) {
    street.on = false; best = 1;
    for (let i = 0; i < SHOPS.length; i++) {
        const S = SHOPS[i], dx = S.px - x, dz = S.pz - z, q = dx * dx + dz * dz;
        if (q > 24 * 24 || !shopPlays(i) || !isOpen(S, minute) || !spellOf(100000 + i, t)) continue;
        take(Math.sqrt(q) / 24, 100000 + i, false, S.music, 0.6, 0.34, 24, S.px, S.pz, S.px, S.pz);
    }
    if (minute < 540 || minute > 1410) return;
    const C = world.chunks;
    for (let i = 0; i < C.length; i++) {
        const c = C[i]; if (x < c.lx0 - 18 || x > c.lx1 + 18 || z < c.lz0 - 18 || z > c.lz1 + 18) continue;
        const L = c.lots;
        for (let l = 0; l < L.length; l++) {
            const B = L[l]; if (B.mil || !housePlays(B)) continue;
            const dx = Math.max(B.x0 - x, 0, x - B.x1), dz = Math.max(B.z0 - z, 0, z - B.z1), q = dx * dx + dz * dz;
            if (q > 18 * 18 || !spellOf(B.k | 0, t)) continue;
            take(Math.sqrt(q) / 18, B.k | 0, true, mix(B.k | 0, 5) & 1 ? 'cafe_1' : 'cafe_2', 0.8, 0.26, 18, B.x0, B.z0, B.x1, B.z1);
        }
    }
}
// each frame: its loudness here and now (street.gain), by the distance and the spell
export function streetGain(x, z, t) {
    if (!street.on) return (street.gain = 0);
    const dx = Math.max(street.x0 - x, 0, x - street.x1), dz = Math.max(street.z0 - z, 0, z - street.z1);
    const k = 1 - Math.sqrt(dx * dx + dz * dz) / street.R;
    return (street.gain = k > 0 ? street.vol * k * spellOf(street.id, t) : 0);
}
