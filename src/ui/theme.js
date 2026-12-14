// The look shared by the menus and the play HUD (0.8.5, owner 2026-11-30): one accent colour for everything (the menus'
// highlights, rules, bars and gradients, the HUD's icons, rings, stars and the weapon box), chosen in Settings > HUD, and
// the HUD's own options: its size and which parts show. One CSS custom property on <html> (--acc, an "r, g, b" triplet)
// carries the accent: every rule that used the gold uses rgba(var(--acc), a) / var(--gold), so a change is one style write
// and nothing per frame. Saved per My PC profile with MyPC.save('hud').
export const ACCENTS = [                      // [name key, hex, "r, g, b"]
    ['gold', '#f3c14e', '243, 193, 78'],
    ['emerald', '#3fd58a', '63, 213, 138'],
    ['teal', '#2fd3c7', '47, 211, 199'],
    ['azure', '#4fa3ff', '79, 163, 255'],
    ['violet', '#a77bff', '167, 123, 255'],
    ['rose', '#ff5fae', '255, 95, 174'],
    ['crimson', '#ff4d5e', '255, 77, 94'],
    ['amber', '#ff9a3c', '255, 154, 60'],
    ['ice', '#dfe8f5', '223, 232, 245']
];
export const HUD_SIZES = [0.8, 0.9, 1, 1.12, 1.25];          // Small .. Extra large (the HUD's corners, scaled by transform)
// the parts that can be shown or hidden (the street's name is off by default, owner 2026-11-30)
export const HUD_PARTS = ['minimap', 'street', 'clock', 'money', 'health', 'armour', 'wanted', 'focus', 'weapon', 'speed'];   // (focus: 0.8.7)
const DEF = { on: true, size: 2, acc: 0, minimap: true, street: false, clock: true, money: true, health: true, armour: true, wanted: true, focus: true, weapon: true, speed: true, mapi: 1073741823, mapv: 6, mapj: 15 };   // (mapv 2, 0.16.27: the clothes shops' bits 18-19)   // (mapi 0.16.22: the map icons shown, 2 bits a kind: src/ui/mapicons.js)
export const hudOpt = Object.assign({}, DEF);
export const theme = { hex: ACCENTS[0][1], rgb: ACCENTS[0][2], ver: 0 };   // ver: bumped on every change (the HUD re-reads)

export function loadHud(v) {
    if (v && typeof v === 'object') for (const k in DEF) if (typeof v[k] === typeof DEF[k]) hudOpt[k] = v[k];
    if (!(hudOpt.mapv >= 2) || !(v && v.mapv >= 2)) { hudOpt.mapi |= 3 << 18; hudOpt.mapv = 2; }   // (an older save: the clothes shops shown on both maps)
    if (!(v && v.mapv >= 3)) { hudOpt.mapi |= 3 << 20; hudOpt.mapv = 3; }   // (the drone shops', bits 20-21)
    if (!(v && v.mapv >= 4)) { hudOpt.mapi |= 15 << 22; hudOpt.mapv = 4; }   // (0.39.0: the car parks and his garages, bits 22-25)
    if (!(v && v.mapv >= 5)) { hudOpt.mapi |= 3 << 26; hudOpt.mapv = 5; }   // (0.39.3: the drone circuits, bits 26-27)
    if (!(v && v.mapv >= 6)) { hudOpt.mapi |= 3 << 28; hudOpt.mapv = 6; }   // (0.40.0: the police station, bits 28-29)
    hudOpt.mapj = hudOpt.mapj | 0;                                                     // (0.58.0: the kinds from 15 on in a second number: fuel, bus)
    hudOpt.size = Math.max(0, Math.min(HUD_SIZES.length - 1, hudOpt.size | 0));
    hudOpt.acc = Math.max(0, Math.min(ACCENTS.length - 1, hudOpt.acc | 0));
    applyTheme();
}
export function saveHud() { try { MyPC.save('hud', Object.assign({}, hudOpt)); } catch (e) { } }
export function resetHud() { Object.assign(hudOpt, DEF); applyTheme(); saveHud(); }
export function isDefaultHud() { for (const k in DEF) if (hudOpt[k] !== DEF[k]) return false; return true; }
export function applyTheme() {
    const A = ACCENTS[hudOpt.acc];
    theme.hex = A[1]; theme.rgb = A[2]; theme.ver++;
    const s = document.documentElement.style;
    s.setProperty('--acc', A[2]); s.setProperty('--gold', A[1]);
    s.setProperty('--hs', String(HUD_SIZES[hudOpt.size]));
}
