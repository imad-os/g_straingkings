// Graphics settings (owner request 2026-11-28): two presets, Detailed and Light, that set every option; the frame rate on
// its own (30 steady or 60); each option can be changed (the preset then reads "Custom"). Saved per My PC profile with
// MyPC.save('gfx', S). The renderer reads G (derive), filled in place: nothing is made per frame. DESIGN.md section 10.
export const RES = [[1280, 720], [1152, 648], [1024, 576], [960, 540], [854, 480], [768, 432]];
// the options in the order of the settings screen; COUNT = how many values each has (fps is 30 or 60)
export const OPTS = ['preset', 'fps', 'res', 'shadows', 'surface', 'build', 'view', 'people', 'cars', 'numbers'];
export const COUNT = { preset: 2, res: RES.length + 1, shadows: 2, surface: 2, build: 3, view: 3, people: 4, cars: 3, numbers: 2 };
const PRESETS = [
    { shadows: 1, surface: 1, build: 2, view: 2, people: 3, cars: 2 },      // 0 Detailed (TV 0.1.5: steady 30)
    { shadows: 0, surface: 0, build: 0, view: 0, people: 1, cars: 0 }       // 1 Light (TV 0.1.5: 60 at ~75k triangles)
];
export const CUSTOM = 2;
// per level: detailed buildings within (m); people's detail levels and how far they are drawn (m); cars the same;
// the far city, palm fronds and street pieces within (m) by view distance; the city's tiles are loaded within LOAD (m)
const LOD = [45, 70, 100], PPL = [0, 16, 32, 56], PPL_L = [[9, 26, 70], [12, 34, 90], [14, 42, 110]];
const CAR_L = [[26, 65, 130], [38, 85, 160], [48, 100, 180]], FAR = [1100, 2000, 3000], CUT = [140, 190, 240], BASE = [320, 400, 460], LOAD = [260, 330, 400];

export function applyPreset(S, p) { const P = PRESETS[p]; for (const k in P) S[k] = P[k]; S.preset = p; return S; }
export function presetOf(S) {
    for (let p = 0; p < PRESETS.length; p++) {
        let same = true;
        for (const k in PRESETS[p]) if (S[k] !== PRESETS[p][k]) same = false;
        if (same) return p;
    }
    return CUSTOM;
}
// the first settings of a profile: Detailed at a steady 30 (Light on the slowest TVs)
export function defaults(tier) { return applyPreset({ preset: 0, fps: 30, res: 0, shadows: 1, surface: 1, build: 2, view: 2, people: 3, cars: 2, numbers: 1 }, tier === 'low' ? 1 : 0); }
// saved data -> settings (anything unknown or broken falls back to the defaults)
export function clean(v, tier) {
    const S = defaults(tier);
    if (v && typeof v === 'object') {
        if (v.fps === 30 || v.fps === 60) S.fps = v.fps;
        for (const k in COUNT) if (k !== 'preset' && Number.isInteger(v[k]) && v[k] >= 0 && v[k] < COUNT[k]) S[k] = v[k];
    }
    S.preset = presetOf(S);
    return S;
}
// one step of an option (left / right on the settings screen)
export function step(S, k, dir) {
    if (k === 'preset') applyPreset(S, S.preset === CUSTOM ? (dir > 0 ? 0 : 1) : (S.preset + 1) % 2);
    else if (k === 'fps') S.fps = S.fps === 30 ? 60 : 30;
    else { S[k] = (S[k] + (dir > 0 ? 1 : COUNT[k] - 1)) % COUNT[k]; S.preset = presetOf(S); }
}
// what the renderer reads
export function derive(S, G) {
    G.fps = S.fps; G.shadow = !!S.shadows; G.nmap = !!S.surface;
    G.lod = LOD[S.build]; G.pplL = PPL_L[S.build]; G.ppl = PPL[S.people]; G.carL = CAR_L[S.cars];
    G.far = FAR[S.view]; G.cut = CUT[S.view]; G.base = BASE[S.view]; G.load = LOAD[S.view];
    G.res = S.res ? S.res - 1 : -1;                  // a fixed resolution, or -1 = automatic
    G.r0 = S.fps === 60 ? 3 : 0;                     // where automatic starts: 960x540 at 60, 1280x720 at 30
    return G;
}
// the value shown on the settings screen
export function valueText(S, k, t) {
    if (k === 'preset') return t.presets[S.preset];
    if (k === 'fps') return t.fpsV[S.fps === 60 ? 1 : 0];
    if (k === 'res') return S.res ? RES[S.res - 1][0] + '×' + RES[S.res - 1][1] : t.resAuto;
    if (k === 'build') return t.buildV[S.build];
    if (k === 'view') return t.viewV[S.view];
    if (k === 'people') return t.peopleV[S.people];
    if (k === 'cars') return t.carsV[S.cars];
    return t.onoff[S[k]];
}
// short name of the settings for the HUD and the measurements
export function modeText(S, t) { return t.presets[S.preset] + '  ·  ' + t.fpsShort[S.fps === 60 ? 1 : 0]; }
export function code(S) { return 'p' + S.preset + ' f' + S.fps + ' r' + S.res + ' sh' + S.shadows + ' su' + S.surface + ' b' + S.build + ' v' + S.view + ' pe' + S.people + ' c' + S.cars; }
