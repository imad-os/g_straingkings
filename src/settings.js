// Graphics settings (owner 2026-11-28): presets Light, Detailed and Ultra (for stronger devices) set every option; the
// frame rate is chosen on its own (30 steady or 60); any option can be changed (the preset then reads "Custom"). Saved per
// My PC profile and kind of device with MyPC.save(gfxKey(kind), S) (src/device.js, 0.72.0). The renderer reads G (derive), filled in place: nothing is made per frame.
// DESIGN.md section 10.
export const RES = [[1920, 1080], [1600, 900], [1280, 720], [1152, 648], [1024, 576], [960, 540], [854, 480], [768, 432]];
export const RES_W = RES.map(r => r[0]);
// the options; COUNT = how many values each has (fps is 30 or 60, res is 0 = automatic or a width of RES)
export const OPTS = ['preset', 'fps', 'res', 'numbers', 'fx', 'blur', 'shadows', 'surface', 'build', 'view', 'people', 'cars', 'carq'];
export const COUNT = { fx: 2, blur: 2, preset: 4, fps: 2, res: RES.length + 1, shadows: 3, surface: 2, build: 4, view: 4, people: 5, cars: 4, carq: 3, numbers: 2 };
const PRESETS = [
    { shadows: 0, surface: 0, build: 0, view: 0, people: 1, cars: 0, carq: 0, fx: 0 },      // 0 Light (TV 0.1.5: 60 at ~75k triangles)
    { shadows: 1, surface: 1, build: 2, view: 2, people: 3, cars: 2, carq: 0, fx: 0 },      // 1 Detailed (TV 0.1.5: steady 30)
    { shadows: 2, surface: 1, build: 3, view: 3, people: 4, cars: 3, carq: 2, fx: 0 },      // 2 Ultra (stronger devices)
    { shadows: 2, surface: 1, build: 3, view: 3, people: 4, cars: 3, carq: 2, fx: 1 }       // 3 Console (0.78.0: an Xbox, a strong PC: src/engine/post.js)
];
export const CUSTOM = 4;
// (0.78.0) the picture effects (option fx: contact shadows, lamps that light, reflections, glow ...) and the sizes above 1920 x 1080 with them: only
// here. A TV or a phone never sees the choice, and never makes a shader or a picture for it
// (0.87.1: every PC, not only one My PC found fast: an Xbox whose browser does not name it counts as a PC, and the picture's size follows the chip anyway)
export const conAllowed = (tier, kind) => kind === 'xbox' || kind === 'pc';
const CON_W = [3840, 2560, 1920, 1600, 1280];
const resW = (S) => S.fx ? CON_W : RES_W;
function resFit(S) { if (S.res && resW(S).indexOf(S.res) < 0) S.res = 0; }                  // (a size the other kind of picture does not have: automatic)
export function countOf(S, k) { return k === 'res' ? resW(S).length + 1 : COUNT[k]; }
// per level: detailed buildings within (m); people (how many; detail levels and how far, m); cars (detail levels and how
// far, m); view distance: tiles loaded within LOAD, streets drawn within BASE, palm fronds within CUT, far city within FAR
const LOD = [45, 70, 100, 140], PPL = [0, 16, 32, 56, 72], PPL_L = [[7, 24, 70], [8, 30, 90], [9, 36, 110], [12, 30, 140]];   // (0.45.0: Ultra was 18 / 55 m: no difference seen at 1080p, people 2.8-3.1 -> 2.1-2.2 ms on the owner's PC; 0.75.0: the others were 9 / 26, 12 / 34, 14 / 42 m: most of the people's time is their triangles, not their clothes)
const CAR_L = [[26, 65, 130], [38, 85, 160], [48, 100, 180], [70, 150, 260]];
const LOAD = [260, 330, 400, 500], BASE = [320, 400, 460, 580], CUT = [140, 190, 240, 330], FAR = [1100, 2000, 3000, 4200];

const PPL_CON = [18, 45, 200];

export function applyPreset(S, p) { const P = PRESETS[p]; for (const k in P) S[k] = P[k]; S.preset = p; resFit(S); return S; }
export function presetOf(S) {
    for (let p = 0; p < PRESETS.length; p++) {
        let same = true;
        for (const k in PRESETS[p]) if (S[k] !== PRESETS[p][k]) same = false;
        if (same) return p;
    }
    return CUSTOM;
}
// a profile's first settings, by the device's speed: Ultra at 60 on strong devices, Detailed at a steady 30 on TVs like
// the owner's, Light on the slowest
// (0.73.0: an Xbox, whichever it is: Detailed at 30, then 60 by itself where it keeps up, a60: src/auto60.js)
export function defaults(tier, kind) {
    const S = { preset: 1, fps: 30, res: 0, shadows: 1, surface: 1, build: 2, view: 2, people: 3, cars: 2, carq: 0, numbers: 1, fx: 0, blur: 1 };
    if (kind === 'xbox') { applyPreset(S, 1); S.a60 = 1; }
    else if (tier === 'high') { applyPreset(S, 2); S.fps = 60; }
    else applyPreset(S, tier === 'low' ? 0 : 1);
    return S;
}
// saved data -> settings (anything unknown or broken falls back to the defaults; 0.1.6 saved the resolution as 1..6)
const OLD_RES = [0, 1280, 1152, 1024, 960, 854, 768];
export function clean(v, tier, kind) {
    const S = defaults(tier, kind);
    if (v && typeof v === 'object') {
        if (S.a60 && v.a60 !== 1) S.a60 = 0;                             // (tried, or his own choice)
        if (v.fps === 30 || v.fps === 60) S.fps = v.fps;
        if (v.fx === 1 && conAllowed(tier, kind)) S.fx = 1;
        if (v.res === 0 || resW(S).indexOf(v.res) >= 0) S.res = v.res;
        else if (Number.isInteger(v.res) && v.res > 0 && v.res < OLD_RES.length) S.res = OLD_RES[v.res];
        for (const k of ['shadows', 'surface', 'build', 'view', 'people', 'cars', 'carq', 'numbers', 'blur']) if (Number.isInteger(v[k]) && v[k] >= 0 && v[k] < COUNT[k]) S[k] = v[k];
    }
    if (S.a60) S.fps = 30;                                              // (left in the middle of the try: from the start)
    S.preset = presetOf(S);
    return S;
}
// one step of an option (left / right): the preset goes Light -> Detailed -> Ultra (-> Console where it is offered: con); Custom only by changing an option
export function step(S, k, dir, con) {
    if (k === 'preset') applyPreset(S, S.preset === CUSTOM ? 1 : Math.max(0, Math.min(con ? 3 : 2, S.preset + dir)));
    else if (k === 'fps') { S.fps = S.fps === 30 ? 60 : 30; if (S.a60) S.a60 = 0; }
    else if (k === 'res') {                                          // right = sharper; the first choice is automatic
        const W = resW(S), i = S.res ? W.length - W.indexOf(S.res) : 0, n = Math.max(0, Math.min(W.length, i + dir));
        S.res = n ? W[W.length - n] : 0;
    }
    else { S[k] = Math.max(0, Math.min(COUNT[k] - 1, S[k] + dir)); S.preset = presetOf(S); resFit(S); }
}
// the position of a value among its choices (for the bars on the settings screen): [index, count]
export function pips(S, k) {
    if (k === 'preset') return [Math.min(S.preset, 3), 4];
    if (k === 'fps') return [S.fps === 60 ? 1 : 0, 2];
    if (k === 'res') return [S.res ? resW(S).length - resW(S).indexOf(S.res) : 0, countOf(S, k)];
    return [S[k], COUNT[k]];
}
// (0.48.0 the menus' panel) one choice of an option set directly, and the text of choice i (menu screens only, not per frame)
export function setIdx(S, k, i) {
    if (k === 'preset') applyPreset(S, Math.max(0, Math.min(3, i)));
    else if (k === 'fps') { S.fps = i ? 60 : 30; if (S.a60) S.a60 = 0; }
    else if (k === 'res') S.res = i ? resW(S)[resW(S).length - i] : 0;
    else { S[k] = Math.max(0, Math.min(COUNT[k] - 1, i)); S.preset = presetOf(S); resFit(S); }
}
export function optText(S, k, i, t) { const C = Object.assign({}, S); setIdx(C, k, i); return valueText(C, k, t); }
// (0.72.0) one step lighter, for the next start after the graphics chip was lost: Console -> Ultra -> Detailed -> Light -> Light with the
// picture one size smaller each time. A custom choice: every option down to Detailed's, or to Light's when it is there already.
// false: nothing left to take away
// kind 'xbox': its automatic size goes up to 1920x1080 on any preset, so 1280x720 is kept too, and 60 is not tried
export function lighter(S, kind) {
    if (S.a60) S.a60 = 0;
    const auto = kind === 'xbox' && !(S.res && S.res <= 1280) ? 1280 : S.res && kind === 'xbox' ? S.res : 0;
    const cost = (P) => { let n = 0; for (const k in P) n += Math.max(0, S[k] - P[k]); return n; };
    if (S.fx) { applyPreset(S, 2); S.res = auto; S.preset = presetOf(S); return true; }
    for (const p of [1, 0]) if (cost(PRESETS[p]) > 0) { for (const k in PRESETS[p]) S[k] = Math.min(S[k], PRESETS[p][k]); S.res = auto; S.preset = presetOf(S); return true; }
    if (S.fps === 60) { S.fps = 30; S.res = auto; return true; }
    const i = S.res ? RES_W.indexOf(S.res) : 4;
    if (i >= RES.length - 1) return false;
    S.res = RES_W[i + 1]; return true;
}
// what the renderer reads. tier: the device's speed, kind: the kind of device (My PC, src/device.js)
export function derive(S, G, tier, kind) {
    G.fps = S.fps; G.shadow = S.shadows > 0; G.shadowSize = S.shadows > 1 ? 2048 : 1024; G.nmap = !!S.surface;
    G.lod = LOD[S.build]; G.pplL = PPL_L[S.people >= 4 ? 3 : Math.min(2, S.build)]; G.ppl = PPL[S.people]; G.carL = CAR_L[S.cars]; G.carq = S.carq;
    G.load = LOAD[S.view]; G.base = BASE[S.view]; G.cut = CUT[S.view]; G.far = FAR[S.view];
    G.res = S.res ? RES_W.indexOf(S.res) : -1;                  // a fixed resolution, or -1 = automatic
    G.rTop = S.build >= 3 || S.shadows > 1 ? 0 : 2;              // automatic: up to 1920x1080 on Ultra, else 1280x720
    G.r0 = S.fps === 60 && G.rTop ? 5 : G.rTop;                  // where automatic starts (960x540 at 60 unless Ultra)
    // (0.78.0) the Console level: its picture is src/engine/post.js's, its size conlevel.js's; what is at its highest reaches further than Ultra
    G.con = !!S.fx; G.blur = !!S.blur;
    if (G.con) {
        if (S.view === 3) { G.load = 620; G.base = 720; G.cut = 430; G.far = 5600; }
        if (S.build === 3) G.lod = 210;
        if (S.shadows > 1) G.shadowSize = 4096;
        if (S.people >= 4) G.pplL = PPL_CON;
    }
    // (0.45.5, owner: "even Light at 30 struggles"; his measure of 0.45.4: at 1280x720 Detailed 20.6 FPS, at 1024x576 his own
    // settings a steady 30) on a TV or phone (My PC's tier below 'high') automatic starts at 960x540 and goes no sharper than
    // 1024x576: it started at 1280x720 at 30 FPS and climbed back to it every minute, a few late seconds each time.
    // (0.72.0: here, so the game's start has it too: before, only after a setting was changed)
    // (0.73.0) an Xbox: from the middle (1280x720 at 30, 1024x576 at 60 or on one My PC found slow) up to 1920x1080 while it is on time
    if (kind === 'xbox') { G.rTop = 0; G.r0 = S.fps === 60 || tier !== 'high' ? 4 : 2; }
    else if (tier !== 'high') { G.rTop = Math.max(G.rTop, 4); G.r0 = Math.max(G.r0, 5); }
    return G;
}
// how heavy the settings are for this device: 0 (light) .. 1 (its limit) .. more (for stronger devices). From the owner's
// TV (DESIGN.md 18.8 / 18.9): ~75k triangles at 60 and ~185k at 30, 960x540 pixels; shadows and surface detail cost pixels.
export function load(S, tier) {
    const tris = 22e3 + [0, 12e3, 26e3, 46e3][S.view] + [14e3, 30e3, 60e3, 95e3][S.build] + PPL[S.people] * 420 + [8e3, 15e3, 25e3, 42e3][S.cars] * [1, 2.6, 4.2][S.carq];   // (vehicle models: more triangles a car)
    const w = S.res || (S.build >= 3 || S.shadows > 1 ? 1920 : S.fps === 60 ? 960 : 1280);
    const px = w * w * 0.5625 * (S.fx ? 1.8 : 1) * (1 + 0.45 * Math.min(1, S.shadows) + 0.15 * (S.shadows > 1 ? 1 : 0) + 0.25 * S.surface);
    const speed = tier === 'high' ? 4 : tier === 'low' ? 0.6 : 1, per = S.fps === 60 ? 1 : 2.4;
    return Math.max(tris / (75e3 * speed * per), px / (960 * 540 * 1.5 * speed * per));
}
// the value shown on the settings screen
export function valueText(S, k, t) {
    if (k === 'preset') return t.presets[S.preset];
    if (k === 'fps') return t.fpsV[S.fps === 60 ? 1 : 0];
    if (k === 'res') return S.res ? S.res + ' × ' + Math.round(S.res * 9 / 16) : t.resAuto;
    if (k === 'shadows') return t.shadowV[S.shadows];
    if (k === 'build') return t.buildV[S.build];
    if (k === 'view') return t.viewV[S.view];
    if (k === 'people') return t.peopleV[S.people];
    if (k === 'cars') return t.carsV[S.cars];
    if (k === 'carq') return t.carqV[S.carq];
    return t.onoff[S[k]];
}
// short name of the settings for the HUD and the measurements
export function modeText(S, t) { return t.presets[S.preset] + '  ·  ' + t.fpsShort[S.fps === 60 ? 1 : 0]; }
export function code(S) { return 'p' + S.preset + ' f' + S.fps + ' r' + S.res + ' sh' + S.shadows + ' su' + S.surface + ' b' + S.build + ' v' + S.view + ' pe' + S.people + ' c' + S.cars + ' cq' + S.carq + (S.fx ? ' fx' + (S.blur ? 1 : 0) : ''); }
