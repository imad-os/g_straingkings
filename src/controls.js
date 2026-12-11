// The controller's buttons (0.6.4, owner 2026-11-29: "an advanced button mapping: each action on any button of the controller,
// the D-pad too"). Two sets, one on foot and one at the wheel: every action is bound to one button of the standard layout
// (MyPC.gamepad indices; + stays the menu, Home stays My PC's), or to none. Saved on the profile with MyPC.save('pad').
// The sticks are not mapped: the left one moves / steers, the right one turns the camera (invert and speed are options).
// Reading a binding allocates nothing (typed arrays, numbers in, numbers out).
export const FOOT = 0, DRIVE = 1, POLICE = 2;   // (0.46.3 POLICE: the officer's own, over the other two's on the same button)
// action ids (strings for the menu and its texts, an index each for the game)
export const ACTS = [
    ['interact', 'sprint', 'attack', 'aim', 'fire', 'wprev', 'wnext', 'map', 'mup', 'mdown', 'mleft', 'mright', 'jump', 'focus', 'gps', 'phone', 'behind', 'kick'],
    ['accel', 'brake', 'handbrake', 'exit', 'sleft', 'sright', 'camera', 'horn', 'map', 'radio', 'rnext', 'rprev', 'rsrc', 'rwheel', 'focus', 'gps', 'lights', 'phone', 'behind'],
    ['cmd', 'siren']
];
export const P = { cmd: 0, siren: 1 };
export const F = { interact: 0, sprint: 1, attack: 2, aim: 3, fire: 4, wprev: 5, wnext: 6, map: 7, up: 8, down: 9, left: 10, right: 11, jump: 12, focus: 13, gps: 14, phone: 15, behind: 16, kick: 17 };
export const D = { accel: 0, brake: 1, hand: 2, exit: 3, left: 4, right: 5, cam: 6, horn: 7, map: 8, radio: 9, rnext: 10, rprev: 11, rsrc: 12, rwheel: 13, focus: 14, gps: 15, lights: 16, phone: 17, behind: 18 };   // (0.9.3: the headlights: auto, dipped, high beam, off)
// 0.9.0 (owner: "the D-pad should not control the character's movements, its buttons are shortcuts for functions"): walking and
// steering are the left stick's only (the TV remote's arrows still walk and steer); these actions are no longer bound or listed
export const MOVE_ACTS = [[8, 9, 10, 11], [4, 5], []];
export const RADIO_ACTS = [9, 10, 11, 12, 13];               // (the car radio's: hidden where My PC has no MyPC.music)
// the defaults: A get in / out, L3 sprint (a click: he sprints until the stick lets go; owner 2026-11-29: "the stick alone runs
// slow, with L3 it runs fast"), B handbrake, Y strike / view, ZL aim / brake, ZR fire / gas, L R weapons, − the city map, the
// D-pad walks / steers, L3 the horn in a car (as in most open-world games)
// 0.51.0 (owner: "make my current buttons mapping the default for the game"): the owner's own profile's 'pad' block. On foot: A interact, L3 sprint,
// Y strike, ZL aim, ZR fire, ◀ / ▶ previous / next weapon, − map, B jump, R3 focus, ▼ GPS, ▲ phone, X kick (look behind: none, ▶ is the next weapon).
// At the wheel: ZR gas, ZL brake, B handbrake, A out, Y view, L3 horn, − map, X radio play / pause, R next, L radio wheel, R3 focus, ▼ lights, ▲ phone
// (steer, previous, source, GPS, look behind: none). The officer's set is unchanged. His slots missing from the older block took the default where free.
export const DEF = [[0, 10, 3, 6, 7, 14, 15, 8, -1, -1, -1, -1, 1, 11, 13, 12, -1, 2], [7, 6, 1, 0, -1, -1, 3, 10, 8, 2, 5, -1, -1, 4, 11, -1, 13, 12, -1], [15, 10]];
export const DEF_XCOL = 1;   // (the owner's green crosshair)
// the former defaults (until 0.50.0), kept for the record:
// [[0, 10, 3, 6, 7, 4, 5, 8, -1, -1, -1, -1, 1, 12, 13, 14, 15, 2], [7, 6, 1, 0, -1, -1, 3, 10, 8, 2, 5, 13, 12, 4, 14, -1, 11, 15, -1], [15, 10]]
//    // (0.46.3, owner: "take a call with D-pad right": the police wheel on ▶ held (a tap: what ▶ does), the siren on L3 tapped (a hold: the horn))   // (0.16.34 look behind, held: ▶ on foot; at the wheel every button is taken: none by default, the right stick pulled down does it)   // (0.10.0: the phone on ◀ on foot, on ▶ at the wheel in the GPS's place: the phone's Maps does it)   // (0.9.3: R3 the headlights in a car)   // (0.9.0 the D-pad: on foot ▲ Focus, ▼ the GPS, ◀ ▶ free; at the wheel ▲ ▼ the radio, ◀ Focus, ▶ the GPS)   // (0.8.2: jump on X; 0.8.3 the car radio: X play / pause, R next, D-pad down previous, D-pad up Radio / Playlists, L held the radio wheel)
const OLD_FOOT = '0,1,3,6,7,4,5,8,12,13,14,15';                // 0.6.4's defaults (sprint on B): taken as the new defaults
// the buttons a player may choose (the standard layout without + and Home)
export const PICK = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15];
const NAMES = ['A', 'B', 'X', 'Y', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L3', 'R3', '▲', '▼', '◀', '▶'];
export const CAM_SPEEDS = [0.6, 0.8, 1, 1.25, 1.55];

export const ctl = {
    b: [Int8Array.from(DEF[0]), Int8Array.from(DEF[1]), Int8Array.from(DEF[2])],                        // action -> button (-1: none)
    rev: [new Int8Array(20).fill(-1), new Int8Array(20).fill(-1), new Int8Array(20).fill(-1)],               // button -> action (-1: none)
    invY: false, cam: 2,                                                         // the right stick: inverted up / down, speed (index of CAM_SPEEDS)
    assist: 5, xcol: DEF_XCOL, xsize: 1, ver: 0                                         // (0.8.2) aim assist 0 (off) .. 10, the crosshair's colour and size (XCOLS, XSIZES); ver: bumped on each change
};
// the crosshair (Settings > Controls > Aiming): its colours (the second: over a target) and sizes
export const XCOLS = [['#ffffff', '#ff4a3d'], ['#5cff7a', '#ff4a3d'], ['#ff4a3d', '#ffd23d'], ['#ffd23d', '#ff4a3d'], ['#4ae3ff', '#ff4a3d'], ['#ff5ce1', '#ffd23d']];
export const XSIZES = [0.7, 1, 1.3, 1.65];
function rebuild() {
    for (let c = 0; c < 3; c++) { const R = ctl.rev[c], B = ctl.b[c]; R.fill(-1); for (let a = 0; a < B.length; a++) if (B[a] >= 0) R[B[a]] = a; }
}
rebuild();

// the controllers: how many, and the one the player moved last (its sticks are read; MyPC.gamepad.axis without a device only
// follows the last pad whose BUTTON changed, so a stick moved before any button press read 0 when standalone). Kept from the
// SDK's events, so nothing is asked (or allocated) per frame.
export const pads = { n: 0, dev: undefined };
let hooked = false;
function hook() {
    const gp = MyPC.gamepad; if (hooked || !gp || !gp.on) return; hooked = true;
    const set = (l) => { pads.n = l.length; if (!l.some(p => p.dev === pads.dev)) pads.dev = l.length ? l[0].dev : undefined; };
    if (gp.pads) set(gp.pads());
    gp.on('pads', set);
    gp.on('axes', (a, dev) => { if (dev && (Math.abs(a[0]) > 0.3 || Math.abs(a[1]) > 0.3 || Math.abs(a[2]) > 0.3 || Math.abs(a[3]) > 0.3)) pads.dev = dev; });
    gp.on('button', (i, p, v, dev) => { if (p && dev) pads.dev = dev; });
}
export function loadControls() {
    hook();
    let s = null; try { s = MyPC.load('pad', null); } catch (e) { s = null; }
    if (!s || typeof s !== 'object' || s.v !== 1) { rebuild(); return; }
    const sets = [s.f, s.d, s.p];
    for (let c = 0; c < 3; c++) {
        let L = sets[c]; if (!Array.isArray(L)) continue;
        if (c === FOOT && L.length === 12) { L = L.slice(); L.push(L.indexOf(2) < 0 ? 2 : -1); }   // (saved before 0.8.2: jump added, on X when free)
        if (c === DRIVE && L.length === 9) { L = L.slice(); for (let k = 9; k < DEF[DRIVE].length; k++) L.push(L.indexOf(DEF[DRIVE][k]) < 0 ? DEF[DRIVE][k] : -1); }   // (before 0.8.3: the radio's, where free)
        if (c === DRIVE && L.length === 17 && L[15] === 15) { L = L.slice(); L[15] = -1; }   // (before 0.10.0: ▶ was the GPS; the phone takes it)
        const old = L.length;
        if (L.length < DEF[c].length && L.length >= DEF[c].length - (c === FOOT ? 4 : 3)) {   // (saved by an older version: the D-pad's walk / steer freed
            L = L.slice(); for (const a of MOVE_ACTS[c]) if (a < L.length) L[a] = -1;   // (0.9.1), the actions added since on their
            for (let k = L.length; k < DEF[c].length; k++) L.push(L.indexOf(DEF[c][k]) < 0 ? DEF[c][k] : -1);   // default button where free
        }
        // (0.21.1, owner: "the kick is not on the list": its own action, on X; the jump, which shared X with it, moves to B if free)
        if (c === FOOT && old < DEF[c].length && L.length === DEF[c].length) {
            L = L.slice(); const J = F.jump, K = F.kick;
            if (L[J] === 2 && L.indexOf(1) < 0) { L[J] = 1; L[K] = 2; } else if (L[K] < 0 && L.indexOf(2) < 0) L[K] = 2; else if (L[K] < 0 && L.indexOf(11) < 0) L[K] = 11;
        }
        if (L.length !== DEF[c].length) continue;
        L = L.slice(); for (const a of MOVE_ACTS[c]) L[a] = -1;
        if (c === FOOT && L.slice(0, 12).join(',') === OLD_FOOT.replace('12,13,14,15', '-1,-1,-1,-1')) L = DEF[FOOT];
        const B = ctl.b[c], used = {};
        let ok = true;
        for (let a = 0; a < L.length; a++) { const v = L[a] | 0; if (v !== -1 && (PICK.indexOf(v) < 0 || used[v])) { ok = false; break; } used[v] = 1; }
        if (ok) for (let a = 0; a < L.length; a++) B[a] = L[a] | 0;
    }
    ctl.invY = !!s.iy; ctl.cam = s.cs >= 0 && s.cs < CAM_SPEEDS.length ? s.cs | 0 : 2;
    ctl.assist = s.as >= 0 && s.as <= 10 ? s.as | 0 : 5; ctl.xcol = s.xc >= 0 && s.xc < XCOLS.length ? s.xc | 0 : DEF_XCOL; ctl.xsize = s.xs >= 0 && s.xs < XSIZES.length ? s.xs | 0 : 1; ctl.ver++;
    rebuild();
}
export function saveControls() { ctl.ver++; try { MyPC.save('pad', { v: 1, f: Array.from(ctl.b[0]), d: Array.from(ctl.b[1]), p: Array.from(ctl.b[2]), iy: ctl.invY ? 1 : 0, cs: ctl.cam, as: ctl.assist, xc: ctl.xcol, xs: ctl.xsize }); } catch (e) { /* standalone without storage */ } }
export function resetControls() { for (let c = 0; c < 3; c++) ctl.b[c].set(DEF[c]); ctl.invY = false; ctl.cam = 2; ctl.assist = 5; ctl.xcol = DEF_XCOL; ctl.xsize = 1; rebuild(); saveControls(); }
// bind action a of set c to button btn (-1: none); the action that had btn gets a's old button (a swap), so nothing is lost
export function bindTo(c, a, btn) {
    if (MOVE_ACTS[c].indexOf(a) >= 0) return;
    const B = ctl.b[c], old = B[a];
    if (btn >= 0) { const o = ctl.rev[c][btn]; if (o >= 0 && o !== a) B[o] = old; }
    B[a] = btn; rebuild(); saveControls();
}
export function isDefault(c) { const B = ctl.b[c], d = DEF[c]; for (let a = 0; a < B.length; a++) if (B[a] !== d[a]) return false; return true; }
// how far the button of action a is held (0..1: the triggers are analog), on any controller
export function val(c, a) {
    const b = ctl.b[c][a], gp = MyPC.gamepad; if (b < 0 || !gp) return 0;
    const v = gp.value(b); return v > 0 ? v : gp.pressed(b) ? 1 : 0;
}
export function down(c, a) { return val(c, a) > 0.3; }
// a stick's click works as a switch (pressed once: on until let go of in the game's own rule), any other button is held
export function isClick(c, a) { const b = ctl.b[c][a]; return b === 10 || b === 11; }
// the action of set c on button i (-1: none)
export function actAt(c, i) { return i >= 0 && i < 20 ? ctl.rev[c][i] : -1; }
export function btnOf(c, a) { return ctl.b[c][a]; }
// the name of a button as printed on the player's controller (A B X Y by letter; ✕ ○ … on a PlayStation pad), else the
// Nintendo names the game uses everywhere
export function glyph(i) {
    if (i < 0) return '—';
    if (i < 4 && MyPC.gamepad && MyPC.gamepad.label) { try { const s = MyPC.gamepad.label(i); if (s && s.length <= 2) return s; } catch (e) { /* older SDK */ } }
    return NAMES[i] || 'B' + i;
}

// the left stick with a round dead zone, rescaled so movement starts smoothly at its edge (as games do: no snapping to the
// axes, full speed before the rim). out[0] = x (right +), out[1] = y (up +), out[2] = how far (0..1)
const DZ = 0.17;
export function stick(ix, iy, out) {
    const gp = MyPC.gamepad;
    if (!gp) { out[0] = out[1] = out[2] = 0; return out; }
    const x = gp.axis(ix, pads.dev), y = -gp.axis(iy, pads.dev), m = Math.sqrt(x * x + y * y);
    if (m < DZ) { out[0] = out[1] = out[2] = 0; return out; }
    const k = Math.min(1, (Math.min(1, m) - DZ) / (1 - DZ)), s = k / m;
    out[0] = x * s; out[1] = y * s; out[2] = k;
    return out;
}
