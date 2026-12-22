// The controller's buttons (0.6.4, owner 2026-11-29: "an advanced button mapping: each action on any button of the controller,
// the D-pad too"). Two sets, one on foot and one at the wheel: every action is bound to one button of the standard layout
// (MyPC.gamepad indices; + stays the menu, Home stays My PC's), or to none. Saved on the profile with MyPC.save('pad').
// The sticks are not mapped: the left one moves / steers, the right one turns the camera (invert and speed are options).
// Reading a binding allocates nothing (typed arrays, numbers in, numbers out).
export const FOOT = 0, DRIVE = 1, POLICE = 2;   // (0.46.3 POLICE: the officer's own, over the other two's on the same button)
// action ids (strings for the menu and its texts, an index each for the game)
export const ACTS = [
    ['interact', 'sprint', 'attack', 'aim', 'fire', 'wprev', 'wnext', 'map', 'mup', 'mdown', 'mleft', 'mright', 'jump', 'focus', 'gps', 'phone', 'behind', 'kick'],
    ['accel', 'brake', 'handbrake', 'exit', 'sleft', 'sright', 'camera', 'horn', 'map', 'radio', 'rnext', 'rprev', 'rsrc', 'rwheel', 'focus', 'gps', 'lights', 'phone', 'behind', 'seat'],
    ['cmd', 'siren']
];
export const P = { cmd: 0, siren: 1 };
export const F = { interact: 0, sprint: 1, attack: 2, aim: 3, fire: 4, wprev: 5, wnext: 6, map: 7, up: 8, down: 9, left: 10, right: 11, jump: 12, focus: 13, gps: 14, phone: 15, behind: 16, kick: 17 };
export const D = { accel: 0, brake: 1, hand: 2, exit: 3, left: 4, right: 5, cam: 6, horn: 7, map: 8, radio: 9, rnext: 10, rprev: 11, rsrc: 12, rwheel: 13, focus: 14, gps: 15, lights: 16, phone: 17, behind: 18, seat: 19 };   // (0.9.3: the headlights: auto, dipped, high beam, off)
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
export const DEF = [[0, 10, 3, 6, 7, 14, 15, 8, -1, -1, -1, -1, 1, 11, 13, 12, -1, 2], [7, 6, 1, 0, -1, -1, 3, 10, 8, 2, 5, -1, -1, 4, 11, -1, 13, 12, -1, 14], [15, 10]];
// (0.65.0 'seat': move to the next free seat of the car, on ◀ / F; a passenger's ZR takes the wheel)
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
    vib: true,                                                                   // (0.73.0) vibration (src/rumble.js)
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
// (0.59.0) n: the controllers plugged in; while the keyboard and mouse are the player's (km.on) it counts as one, so the game
// plays as with a controller (free aim, the camera on the mouse, the prompts with the keys' names)
export const pads = { np: 0, dev: undefined, xbox: false, list: [], get n() { return km.on ? Math.max(1, this.np) : this.np; } };
let hooked = false;
function hook() {
    const gp = MyPC.gamepad; if (hooked || !gp || !gp.on) return; hooked = true;
    const set = (l) => { pads.np = l.length; pads.list = l; if (!l.some(p => p.dev === pads.dev)) pads.dev = l.length ? l[0].dev : undefined; };
    if (gp.pads) set(gp.pads());
    gp.on('pads', set);
    gp.on('axes', (a, dev) => { if (dev && (Math.abs(a[0]) > 0.3 || Math.abs(a[1]) > 0.3 || Math.abs(a[2]) > 0.3 || Math.abs(a[3]) > 0.3)) { pads.dev = dev; kmSet(false); } });
    gp.on('button', (i, p, v, dev) => { if (p && dev) pads.dev = dev; if (p) kmSet(false); });   // (0.59.0: a controller's button: the controller is the player's again)
}
export function loadControls() {
    hook(); loadKeys();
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
    ctl.vib = s.vb !== 0; ctl.invY = !!s.iy; ctl.cam = s.cs >= 0 && s.cs < CAM_SPEEDS.length ? s.cs | 0 : 2;
    ctl.assist = s.as >= 0 && s.as <= 10 ? s.as | 0 : 5; ctl.xcol = s.xc >= 0 && s.xc < XCOLS.length ? s.xc | 0 : DEF_XCOL; ctl.xsize = s.xs >= 0 && s.xs < XSIZES.length ? s.xs | 0 : 1; ctl.ver++;
    rebuild();
}
export function saveControls() { ctl.ver++; try { MyPC.save('pad', { v: 1, f: Array.from(ctl.b[0]), d: Array.from(ctl.b[1]), p: Array.from(ctl.b[2]), vb: ctl.vib ? 1 : 0, iy: ctl.invY ? 1 : 0, cs: ctl.cam, as: ctl.assist, xc: ctl.xcol, xs: ctl.xsize }); } catch (e) { /* standalone without storage */ } }
export function resetControls() { for (let c = 0; c < 3; c++) ctl.b[c].set(DEF[c]); ctl.vib = true; ctl.invY = false; ctl.cam = 2; ctl.assist = 5; ctl.xcol = DEF_XCOL; ctl.xsize = 1; rebuild(); saveControls(); }
// bind action a of set c to button btn (-1: none); the action that had btn gets a's old button (a swap), so nothing is lost
export function bindTo(c, a, btn) {
    if (MOVE_ACTS[c].indexOf(a) >= 0) return;
    const B = ctl.b[c], old = B[a];
    if (btn >= 0) { const o = ctl.rev[c][btn]; if (o >= 0 && o !== a) B[o] = old; }
    B[a] = btn; rebuild(); saveControls();
}
export function isDefault(c) { const B = ctl.b[c], d = DEF[c]; for (let a = 0; a < B.length; a++) if (B[a] !== d[a]) return false; return true; }
// (0.70.0 Play together) while the pause menu or the city map is open the world goes on (one world for two), but nothing he holds
// reaches the game: main.js sets gate.off around its step (the menu and the map read their own input outside it)
export const gate = { off: false };
// how far the button of action a is held (0..1: the triggers are analog), on any controller
export function val(c, a) {
    if (gate.off) return 0;
    const k = kb.b[c][a]; if (k >= KB0 && km.held[k - KB0]) return 1;   // (0.59.0: its key, held)
    const b = ctl.b[c][a], gp = MyPC.gamepad; if (b < 0 || !gp) return 0;
    const v = gp.value(b); return v > 0 ? v : gp.pressed(b) ? 1 : 0;
}
export function down(c, a) { return val(c, a) > 0.3; }
// a stick's click works as a switch (pressed once: on until let go of in the game's own rule), any other button is held
// (a key is always held: Shift runs while held)
export function isClick(c, a) { if (km.on) return false; const b = ctl.b[c][a]; return b === 10 || b === 11; }
// the action of set c on button i (-1: none); i >= KB0: a key or a mouse button (km below)
export function actAt(c, i) { return i >= KB0 ? (i - KB0 < KMAX ? kb.rev[c][i - KB0] : -1) : i >= 0 && i < 20 ? ctl.rev[c][i] : -1; }
// the button of action a: the key's while the keyboard is the player's (the prompts name what he presses)
export function btnOf(c, a) { return km.on ? kb.b[c][a] : ctl.b[c][a]; }
// the name of a button as printed on the player's controller (A B X Y by letter; ✕ ○ … on a PlayStation pad; 0.73.0: the others
// too: LB RB LT RT View Menu LS RS on an Xbox pad), else the Nintendo names the game uses everywhere. pads.xbox: the game runs on an
// Xbox (main.js): its pads are always Xbox pads, whatever name the browser gives them
const XBOX_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', '▲', '▼', '◀', '▶'];
export function layout() { if (pads.xbox) return 'xbox'; for (let i = 0; i < pads.list.length; i++) if (pads.list[i].dev === pads.dev) return pads.list[i].layout || 'other'; return 'other'; }
// a text that names the buttons ("A / R, L zoom", "−", "+: the menu") with the names printed on his controller
export function btnText(s) {
    if (glyph(6) === 'ZL') return s;
    return s.replace(/\b(ZL|ZR|L3|R3)\b/g, (m) => glyph(m === 'ZL' ? 6 : m === 'ZR' ? 7 : m === 'L3' ? 10 : 11))
        .replace(/(^|[\s/])([LR])(?=$|[\s/,.])/g, (m, a, b) => a + glyph(b === 'L' ? 4 : 5)).replace(/(: ?)−/g, (m, a) => a + glyph(8)).replace(/\+(?=\s?:)/g, () => glyph(9));
}
export function glyph(i) {
    if (i < 0) return '—';
    if (i >= KB0) return keyName(i);
    if (pads.xbox) return XBOX_NAMES[i] || 'B' + i;
    if (MyPC.gamepad && MyPC.gamepad.label) { try { const s = MyPC.gamepad.label(i, pads.dev); if (s && s[0] !== '#') return s; } catch (e) { /* older SDK */ } }
    return NAMES[i] || 'B' + i;
}

// the left stick with a round dead zone, rescaled so movement starts smoothly at its edge (as games do: no snapping to the
// axes, full speed before the rim). out[0] = x (right +), out[1] = y (up +), out[2] = how far (0..1)
const DZ = 0.17;
export function stick(ix, iy, out) {
    const gp = MyPC.gamepad;
    if (!gp || gate.off) { out[0] = out[1] = out[2] = 0; return out; }
    const x = gp.axis(ix, pads.dev), y = -gp.axis(iy, pads.dev), m = Math.sqrt(x * x + y * y);
    if (m < DZ) { out[0] = out[1] = out[2] = 0; return out; }
    const k = Math.min(1, (Math.min(1, m) - DZ) / (1 - DZ)), s = k / m;
    out[0] = x * s; out[1] = y * s; out[2] = k;
    return out;
}

// ---------------------------------------------------------------- 0.59.0: the keyboard and the mouse
// (owner 2026-12-14: "when a mouse and keyboard are connected and pressed, switch to them, map them, without touching the
// controller's mapping"). Each key or mouse button the game knows gets an id from KB0 up, so the rest of the game reads it as
// one more button (actAt, btnOf, glyph, val). Its own three sets, saved apart from the controller's: MyPC.save('keys').
// The page only hears the keyboard once it has the focus (a click on the game): until then the TV's own keys go to My PC.
export const KB0 = 100, KMAX = 120;
const KCODE = [], KLBL = [];                          // id - KB0 -> KeyboardEvent.code ('M0'..'M4' the mouse's buttons, 'WU' / 'WD' its wheel), the name printed on it
function keyId(code) {
    if (!code) return -1;
    let i = KCODE.indexOf(code); if (i < 0 && KCODE.length < KMAX) { i = KCODE.length; KCODE.push(code); KLBL.push(''); }
    return i < 0 ? -1 : KB0 + i;
}
export function keyCode(id) { return id >= KB0 && id - KB0 < KCODE.length ? KCODE[id - KB0] : ''; }
// the defaults (KeyboardEvent.code: where the key is, so WASD stays under the left hand on an AZERTY keyboard, as ZQSD)
export const KDEF = [
    ['KeyE', 'ShiftLeft', 'KeyF', 'M2', 'M0', 'WU', 'WD', 'KeyM', 'KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyQ', 'KeyG', 'KeyT', 'KeyC', 'KeyR'],
    ['KeyW', 'KeyS', 'Space', 'KeyE', 'KeyA', 'KeyD', 'KeyV', 'KeyH', 'KeyM', 'KeyR', 'KeyN', 'KeyB', '', 'KeyX', 'KeyQ', 'KeyG', 'KeyL', 'KeyT', 'KeyC', 'KeyF'],
    ['KeyZ', 'KeyH']                                                            // (the siren on the horn's key: a tap the siren, held the horn, as on a controller)
];
export const km = {
    on: false,                                        // the keyboard and mouse are the player's (the last thing he used)
    held: new Uint8Array(KMAX), taken: new Uint8Array(KMAX),   // held now; pressed in play and kept from My PC (its release too)
    sens: 5, invY: false,                             // the mouse: speed 1..10, up / down inverted
    dx: 0, dy: 0, vx: 0, vy: 0,                       // the mouse's movement since the last frame; a right stick made of it (the wheels, a cockpit, the aircraft)
    lock: false, cap: null, ver: 0, onChange: null
};
export const kb = {
    b: [new Int16Array(ACTS[0].length).fill(-1), new Int16Array(ACTS[1].length).fill(-1), new Int16Array(ACTS[2].length).fill(-1)],
    rev: [new Int8Array(KMAX).fill(-1), new Int8Array(KMAX).fill(-1), new Int8Array(KMAX).fill(-1)]
};
function kbRebuild() { for (let c = 0; c < 3; c++) { const R = kb.rev[c], B = kb.b[c]; R.fill(-1); for (let a = 0; a < B.length; a++) if (B[a] >= KB0) R[B[a] - KB0] = a; } }
function kbDefaults() { for (let c = 0; c < 3; c++) for (let a = 0; a < KDEF[c].length; a++) kb.b[c][a] = keyId(KDEF[c][a]); km.sens = 5; km.invY = false; kbRebuild(); }
kbDefaults();
const okCode = (s) => typeof s === 'string' && s.length > 0 && s.length < 24 && /^[A-Za-z0-9]+$/.test(s);
function loadKeys() {
    let s = null; try { s = MyPC.load('keys', null); } catch (e) { s = null; }
    if (!s || typeof s !== 'object' || s.v !== 1) return;
    if (s.lb && typeof s.lb === 'object') for (const k in s.lb) { const v = s.lb[k]; if (okCode(k) && typeof v === 'string' && v.length <= 3) { const i = keyId(k); if (i >= 0) KLBL[i - KB0] = v; } }
    const sets = [s.f, s.d, s.p];
    for (let c = 0; c < 3; c++) {
        const L = sets[c]; if (!Array.isArray(L)) continue;
        const B = kb.b[c], used = {};
        for (let a = 0; a < B.length; a++) {
            const v = a < L.length ? L[a] : KDEF[c][a];                       // (an action added later: its default key)
            const id = okCode(v) && !used[v] ? keyId(v) : -1; B[a] = id; if (id >= 0) used[v] = 1;
        }
        for (let a = L.length; a < B.length; a++) if (B[a] >= 0 && L.indexOf(KDEF[c][a]) >= 0) B[a] = -1;   // (its default taken meanwhile)
    }
    km.sens = s.ms >= 1 && s.ms <= 10 ? s.ms | 0 : 5; km.invY = !!s.mi;
    kbRebuild(); ctl.ver++;
}
export function saveKeys() {
    ctl.ver++; km.ver++;
    const codes = (c) => Array.from(kb.b[c], id => keyCode(id)), lb = {};
    for (let c = 0; c < 3; c++) for (const id of kb.b[c]) { const k = keyCode(id); if (k && KLBL[id - KB0]) lb[k] = KLBL[id - KB0]; }
    try { MyPC.save('keys', { v: 1, f: codes(0), d: codes(1), p: codes(2), lb, ms: km.sens, mi: km.invY ? 1 : 0 }); } catch (e) { /* standalone without storage */ }
}
export function resetKeys() { kbDefaults(); saveKeys(); }
// action a of set c on key id (-1: none); the action that had it takes a's old key (a swap, as on the controller)
export function kbBind(c, a, id) {
    const B = kb.b[c], old = B[a];
    if (id >= KB0) { const o = kb.rev[c][id - KB0]; if (o >= 0 && o !== a) B[o] = old; }
    B[a] = id; kbRebuild(); saveKeys();
}
export function kbDefault(c) { const B = kb.b[c]; for (let a = 0; a < B.length; a++) if (keyCode(B[a]) !== KDEF[c][a]) return false; return true; }
// the name of a key or mouse button: the letter printed on it (learnt from the keyboard itself), else from its place
let textOf = () => ({});
export function keyText(f) { textOf = f; }
const KN = { Space: 'k_space', Enter: '↵', NumpadEnter: '↵', Backspace: '⌫', Tab: 'Tab', CapsLock: 'Caps', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', MetaLeft: 'Win', MetaRight: 'Win',
    M0: 'k_m0', M1: 'k_m1', M2: 'k_m2', M3: 'k_m3', M4: 'k_m4', WU: 'k_wu', WD: 'k_wd', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn' };
export function keyName(id) {
    if (id < KB0 || id - KB0 >= KCODE.length) return '—';
    const code = KCODE[id - KB0], n = KN[code];
    if (n && n.indexOf('k_') === 0) return textOf()[n] || code;
    if (KLBL[id - KB0]) return KLBL[id - KB0];
    if (n) return n;
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit\d$/.test(code)) return code.slice(5);
    if (/^Numpad/.test(code)) return 'Num ' + code.slice(6);
    return code.length > 6 ? code.slice(0, 6) : code;
}
export function isMouse(id) { const k = keyCode(id); return k.length === 2 && (k[0] === 'M' || k[0] === 'W'); }
// a stick read: the controller's axis i; with the keyboard and mouse, the mouse's own stick for the right one (2, 3)
export function axis(i) {
    if (gate.off) return 0;
    const gp = MyPC.gamepad; let v = gp ? +gp.axis(i, pads.dev) || 0 : 0;
    if (km.on && (i === 2 || i === 3)) { const m = i === 2 ? km.vx : km.vy; if (Math.abs(m) > Math.abs(v)) v = m; }
    return v;
}
// the mouse's stick from its movement this frame (a push that eases back to the middle; nothing allocated)
export function kmStick(dt, dx, dy) {
    const k = Math.exp(-dt * 5); km.vx = km.vx * k + dx * 0.012; km.vy = km.vy * k + dy * 0.012;
    const m = Math.sqrt(km.vx * km.vx + km.vy * km.vy); if (m > 1) { km.vx /= m; km.vy /= m; } else if (m < 0.02) km.vx = km.vy = 0;
}
export function kmSet(on) {
    if (km.on === on) return;
    km.on = on; km.ver++; ctl.ver++; km.vx = km.vy = 0;
    if (!on) kmRelease();
    if (km.onChange) km.onChange(on);
}
let kmPress = null;
export function kmRelease() {                                          // every key let go of (the page lost the focus, a pause)
    for (let i = 0; i < KMAX; i++) { km.held[i] = 0; if (km.taken[i]) { km.taken[i] = 0; if (kmPress) kmPress(KB0 + i, false); } }
}
// the keys a TV remote sends too (arrows, OK, Back, the colour and media keys): they never switch the controls over
function remoteKey(k) { return (k >= 37 && k <= 40) || k === 13 || k === 10009 || k >= 400; }
// H: wants(id, keyCode) a key the game takes now (in play, bound); press(id, down) its press; playing() the mouse may be
// locked to the picture (in play); el the picture. The listeners sit on the window and catch first: a key the game takes
// never reaches My PC (no Space as OK nor Shift as Run behind the player's own action).
export function kmInit(H) {
    kmPress = H.press;
    let touchT = -1e9, capKey = 0;
    try {                                                                // the letters as this keyboard prints them (Z Q S D on an AZERTY one)
        if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => {
            for (let i = 0; i < KCODE.length; i++) { const k = m.get(KCODE[i]); if (k && k.length === 1 && /^Key|^Digit/.test(KCODE[i])) KLBL[i] = k.toUpperCase(); }
            km.ver++; ctl.ver++;
        }).catch(() => { });
    } catch (e) { /* not offered in this frame */ }
    const fromTouch = (e) => (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) || performance.now() - touchT < 900;
    const learn = (id, e) => { const k = e.key; if (k && k.length === 1 && k !== ' ' && /^Key|^Digit/.test(e.code)) { const u = k.toUpperCase(); if (KLBL[id - KB0] !== u) { KLBL[id - KB0] = u; km.ver++; ctl.ver++; } } };
    const kd = (e) => {
        const kc = e.keyCode | 0; if (kc === 229) return;                 // (a text composition)
        const code = e.code || (kc ? 'K' + kc : '');
        if (km.cap) {                                                    // the menu waits for a key to bind
            if (kc === 9 || kc === 117 || kc >= 400) return;               // (Tab, F6, the media keys: My PC's)
            e.preventDefault(); e.stopPropagation(); capKey = kc; if (e.repeat) return;
            if (!remoteKey(kc)) kmSet(true);
            const id = kc === 27 || kc === 10009 ? -2 : kc === 8 || kc === 46 ? -1 : keyId(code);   // (Esc: cancel; Backspace / Delete: no key)
            if (id >= KB0) learn(id, e);
            km.cap(id);
            return;
        }
        if (remoteKey(kc) && !km.on) return;                              // (a remote's key while the controller plays: My PC's, as always)
        if (kc === 27 || kc === 9 || kc === 117 || kc === 10009) { if (!remoteKey(kc)) kmSet(true); return; }   // (Esc: the menu; Tab, F6: My PC's)
        const id = keyId(code); if (id < 0) return;
        if (!remoteKey(kc)) kmSet(true);
        const i = id - KB0;
        learn(id, e);
        if (km.taken[i]) { e.preventDefault(); e.stopPropagation(); return; }   // (the key's repeats)
        if (e.repeat) return;
        km.held[i] = 1;
        if (H.wants(id, kc)) { e.preventDefault(); e.stopPropagation(); km.taken[i] = 1; H.press(id, true); }
    };
    const ku = (e) => {
        const kc = e.keyCode | 0;
        if (capKey && kc === capKey) { capKey = 0; e.preventDefault(); e.stopPropagation(); return; }
        const i = KCODE.indexOf(e.code || (kc ? 'K' + kc : '')); if (i < 0) return;
        km.held[i] = 0;
        if (km.taken[i]) { km.taken[i] = 0; e.preventDefault(); e.stopPropagation(); H.press(KB0 + i, false); }
    };
    const md = (e) => {
        if (fromTouch(e)) return;
        if (km.cap) {                                                    // (the first click only gives the page the focus)
            if (!document.hasFocus()) return;
            e.preventDefault(); e.stopPropagation(); kmSet(true); km.cap(keyId('M' + e.button)); return;
        }
        if (!km.lock) {
            if (H.playing() && e.button === 0 && H.cursor && !km.on && H.cursor()) { e.preventDefault(); return; }   // (0.73.0 an Xbox: Edge's pointer, moved by the controller: no mouse to lock)
            if (H.playing() && e.button === 0) { kmSet(true); try { window.focus(); } catch (x) { } try { H.el.requestPointerLock(); } catch (x) { } e.preventDefault(); }
            return;
        }
        kmSet(true);
        const id = keyId('M' + e.button), i = id - KB0; if (id < 0) return;
        km.held[i] = 1; e.preventDefault();
        if (!km.taken[i] && H.wants(id, 0)) { km.taken[i] = 1; H.press(id, true); }
    };
    const mu = (e) => {
        const i = KCODE.indexOf('M' + e.button); if (i < 0) return;
        km.held[i] = 0;
        if (km.taken[i]) { km.taken[i] = 0; H.press(KB0 + i, false); }
    };
    const wh = (e) => {
        if (fromTouch(e) || !e.deltaY) return;
        const id = keyId(e.deltaY < 0 ? 'WU' : 'WD');
        if (km.cap) { if (document.hasFocus()) { e.preventDefault(); kmSet(true); km.cap(id); } return; }
        if (!km.lock) return;
        e.preventDefault(); kmSet(true);
        if (H.wants(id, 0)) { H.press(id, true); H.press(id, false); }  // (a notch: pressed and let go)
    };
    const mm = (e) => { if (!km.lock) return; const x = e.movementX || 0, y = e.movementY || 0; if (x || y) { km.dx += x; km.dy += y; kmSet(true); } };
    const plc = () => {                                                // (Esc frees the mouse in the browser itself: the game pauses, H.lost)
        const was = km.lock; km.lock = document.pointerLockElement === H.el;
        if (!km.lock) { km.dx = km.dy = 0; if (was && !unlocking && H.lost) H.lost(); unlocking = false; }
    };
    const cm = (e) => { if (km.lock || km.cap) e.preventDefault(); };
    const ts = () => { touchT = performance.now(); };
    const bl = () => kmRelease();
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
    window.addEventListener('mousedown', md, true); window.addEventListener('mouseup', mu, true);
    window.addEventListener('wheel', wh, { capture: true, passive: false }); window.addEventListener('mousemove', mm, true);
    window.addEventListener('contextmenu', cm, true); window.addEventListener('touchstart', ts, { capture: true, passive: true });
    window.addEventListener('blur', bl);
    document.addEventListener('pointerlockchange', plc);
    return () => {
        window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true);
        window.removeEventListener('mousedown', md, true); window.removeEventListener('mouseup', mu, true);
        window.removeEventListener('wheel', wh, { capture: true }); window.removeEventListener('mousemove', mm, true);
        window.removeEventListener('contextmenu', cm, true); window.removeEventListener('touchstart', ts, { capture: true });
        window.removeEventListener('blur', bl); document.removeEventListener('pointerlockchange', plc);
        try { if (document.pointerLockElement) document.exitPointerLock(); } catch (x) { }
    };
}
// the mouse's movement since the last frame, taken (main.js turns the camera with it, or feeds the mouse's stick)
export function kmTake(out) { out[0] = km.dx; out[1] = km.dy; km.dx = km.dy = 0; return out; }
let unlocking = false;
export function kmUnlock() { try { if (document.pointerLockElement) { unlocking = true; document.exitPointerLock(); } } catch (x) { } }
