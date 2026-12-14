// (0.59.0) the keyboard and the mouse, logic only (no browser): the owner (2026-12-14) "when a mouse and keyboard are connected and
// pressed it should switch to them, be able to map them, and not affect the controller's mappings". src/controls.js with a stand-in
// My PC (storage, a controller) and a stand-in window that the test sends key and mouse events through.   node tests/keys-logic.mjs
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0; const ok = (c, s) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) fails++; };
// stand-ins: My PC (saved blocks, one controller with its listeners), the window and the document (listeners, focus, pointer lock)
const store = {}, padL = {}, gpBtn = new Uint8Array(20), gpAx = new Float32Array(4);
globalThis.MyPC = { load: (k, d) => (k in store ? JSON.parse(store[k]) : d), save: (k, v) => { store[k] = JSON.stringify(v); },
    gamepad: { on: (e, f) => { (padL[e] = padL[e] || []).push(f); }, pads: () => [{ dev: 'pad0' }], value: () => 0, pressed: (b) => !!gpBtn[b], axis: (i) => gpAx[i], label: () => '' } };
const winL = {}, docL = {};
let focused = true, lockEl = null;
const target = (L) => ({ addEventListener: (e, f) => { (L[e] = L[e] || []).push(f); }, removeEventListener: (e, f) => { if (L[e]) L[e] = L[e].filter(x => x !== f); } });
globalThis.window = Object.assign(target(winL), { focus() { } });
globalThis.document = Object.assign(target(docL), { hasFocus: () => focused, exitPointerLock() { lockEl = null; for (const f of docL.pointerlockchange || []) f(); } });
Object.defineProperty(document, 'pointerLockElement', { get: () => lockEl });
const canvas = { requestPointerLock() { lockEl = canvas; for (const f of docL.pointerlockchange || []) f(); } };
function ev(type, o) { const e = Object.assign({ type, stopped: false, prevented: false, repeat: false, stopPropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; } }, o); for (const f of winL[type] || []) f(e); return e; }
const key = (type, code, keyCode, k) => ev(type, { code, keyCode, key: k || '' });

const C = await import(pathToFileURL(path.join(ROOT, 'src/controls.js')).href);
const { FOOT, DRIVE, POLICE, F, D, P, ctl, km, kb, KB0, loadControls, saveControls, val, down, actAt, btnOf, glyph, isClick, pads, kbBind, keyName, axis, kmInit, kmStick, kmTake, resetKeys } = C;

// a controller profile saved before (0.58.0): its mapping must stay exactly as it was
store.pad = JSON.stringify({ v: 1, f: Array.from(ctl.b[0]), d: Array.from(ctl.b[1]), p: Array.from(ctl.b[2]), iy: 0, cs: 2, as: 5, xc: 1, xs: 1 });
const padBefore = store.pad;
loadControls();
ok(!km.on && pads.n === 1, 'a controller plugged in: the controller plays (pads.n 1, keyboard off)');
ok(btnOf(FOOT, F.interact) === 0 && glyph(btnOf(FOOT, F.interact)) === 'A', 'on foot, interact is the controller\'s A');

// the game's side: what it takes in play, and what reached it
let playing = true; const got = [];
const off = kmInit({ el: canvas, playing: () => playing, wants: (id, kc) => playing && (actAt(FOOT, id) >= 0 || actAt(POLICE, id) >= 0), press: (id, d) => got.push([id, d]) });
// a key a TV remote can't send: the keyboard becomes the player's
let e = key('keydown', 'KeyE', 69, 'e');
ok(km.on, 'E pressed: the keyboard and mouse take over');
ok(pads.n >= 1, 'the game still plays with a controller\'s rules (free aim, the camera on the mouse)');
ok(e.stopped && e.prevented, 'a bound key in play is the game\'s: My PC does not get it too');
ok(got.length === 1 && actAt(FOOT, got[0][0]) === F.interact && got[0][1] === true, 'E reaches the game as interact (pressed)');
ok(glyph(btnOf(FOOT, F.interact)) === 'E', 'the prompt names the key: E');
key('keyup', 'KeyE', 69);
ok(got.length === 2 && got[1][1] === false, 'its release reaches the game too');
// held keys: walking, sprint held (no click switch on a keyboard)
key('keydown', 'KeyW', 87, 'w'); key('keydown', 'ShiftLeft', 16, 'Shift');
ok(down(FOOT, F.up) && val(FOOT, F.sprint) === 1, 'W walks ahead, Shift held sprints');
ok(!isClick(FOOT, F.sprint), 'sprint is held on a keyboard, not a stick click switch');
key('keyup', 'KeyW', 87); key('keyup', 'ShiftLeft', 16);
ok(!down(FOOT, F.up), 'W let go: he stops');
// an unbound key is not taken: My PC gets it as always (Esc: the menu)
e = key('keydown', 'Escape', 27);
ok(!e.stopped, 'Esc is never taken: it opens the menu through My PC');
e = key('keydown', 'ArrowUp', 38); key('keyup', 'ArrowUp', 38);
ok(!e.stopped, 'the arrows (unbound) go on to My PC as the remote\'s arrows');
// the mouse: a first click locks it to the picture (and does not fire), then its buttons and its movement
let n0 = got.length;
ev('mousedown', { button: 0 });
ok(km.lock && got.length === n0, 'the first click locks the mouse to the picture, nothing fired');
ev('mousedown', { button: 2 }); ev('mousedown', { button: 0 });
ok(down(FOOT, F.aim) && down(FOOT, F.fire), 'right button held aims, left button held fires');
ev('mouseup', { button: 0 }); ev('mouseup', { button: 2 });
ok(!down(FOOT, F.aim) && !down(FOOT, F.fire), 'both let go');
n0 = got.length; ev('wheel', { deltaY: 100 });
ok(got.length === n0 + 2 && actAt(FOOT, got[n0][0]) === F.wnext, 'a wheel notch down: the next weapon (pressed and let go)');
ev('mousemove', { movementX: 40, movementY: -10 }); const MD = new Float32Array(2); kmTake(MD);
ok(MD[0] === 40 && MD[1] === -10, 'the mouse\'s movement is taken each frame (the camera turns with it)');
kmStick(1 / 60, 30, 0);
ok(axis(2) > 0.3, 'the mouse\'s stick works as the right stick (the radio and police wheels, a cockpit)');
// a controller's button: back to the controller, its mapping untouched
for (const f of padL.button) f(0, true, 1, 'pad0');
ok(!km.on && btnOf(FOOT, F.interact) === 0, 'a controller button pressed: the controller plays again, interact on A');
ok(axis(2) === 0, 'the mouse\'s stick is off with the controller');
e = key('keydown', 'ArrowLeft', 37); key('keyup', 'ArrowLeft', 37);
ok(!km.on && !e.stopped, 'a remote\'s arrow does not take the controls over');
// rebinding a key swaps, and leaves the controller's buttons alone
const interactKey = kb.b[FOOT][F.interact], jumpKey = kb.b[FOOT][F.jump];
kbBind(FOOT, F.interact, jumpKey);
ok(kb.b[FOOT][F.interact] === jumpKey && kb.b[FOOT][F.jump] === interactKey, 'interact put on Space: jump takes E (a swap)');
saveControls();
ok(JSON.parse(store.pad).f.join() === JSON.parse(padBefore).f.join() && JSON.parse(store.pad).d.join() === JSON.parse(padBefore).d.join(), 'the controller\'s saved mapping is unchanged');
ok(!!store.keys && JSON.parse(store.keys).f[F.interact] === 'Space', 'the keys are saved on their own (MyPC.save keys)');
// saved and loaded back
kb.b[FOOT][F.interact] = -1; loadControls();
ok(keyName(kb.b[FOOT][F.interact]) === C.keyName(jumpKey) && kb.b[FOOT][F.jump] === interactKey, 'loaded back: interact on Space, jump on E');
// the menu's capture: the next key pressed is the action's
let capId = 0; km.cap = (id) => { capId = id; };
e = key('keydown', 'KeyK', 75, 'k');
ok(capId >= KB0 && keyName(capId) === 'K' && e.stopped, 'binding: K pressed is caught for the menu, not played');
key('keyup', 'KeyK', 75);
key('keydown', 'Escape', 27); ok(capId === -2, 'binding: Esc cancels'); key('keyup', 'Escape', 27);
key('keydown', 'Backspace', 8); ok(capId === -1, 'binding: Backspace leaves the action without a key'); key('keyup', 'Backspace', 8);
km.cap = null;
// an AZERTY keyboard: the key where W is prints Z, and the game names it so
key('keydown', 'KeyW', 87, 'z'); key('keyup', 'KeyW', 87);
ok(glyph(kb.b[FOOT][F.up]) === 'Z', 'on an AZERTY keyboard the walk-ahead key is named Z');
// the focus lost: no key stays held, a key taken in play is let go of
key('keydown', 'KeyS', 83, 's'); n0 = got.length;
for (const f of winL.blur || []) f({});
ok(!down(FOOT, F.down) && got.length === n0 + 1 && got[n0][1] === false, 'the page loses the focus: S let go of (no stuck walk)');
// the police set: Z holds the commands wheel
resetKeys();
ok(keyName(kb.b[POLICE][P.cmd]) !== '—' && kb.b[POLICE][P.siren] === kb.b[DRIVE][D.horn], 'police: the wheel on its own key, the siren on the horn\'s key (tap siren, hold horn)');
off();
ok(!(winL.keydown || []).length, 'onDestroy: the listeners are gone');
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
