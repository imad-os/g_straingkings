// (0.73.0) vibration: My PC does it (MyPC.gamepad.vibrate, its build 221: a game never reaches the controller itself there), else the page
// (opened alone, or "Read the controllers directly" allowed: Gamepad API vibrationActuator). A TV or a pad without motors: nothing. Shots, explosions, crashes, kerbs, blows and wounds each give one short buzz: strong
// = the heavy motor, weak = the light one (0..1), ms = how long. A stronger one takes over, a weaker one waits its turn (dropped).
// On or off in Settings > Controls (ctl.vib, on the profile). Called on events only, never every frame.
import { ctl, pads, km } from './controls.js';
export const rumble = { n: 0, strong: 0, weak: 0, ms: 0, until: 0, cur: 0 };   // (n and the last buzz: for the checks)
const FX = { startDelay: 0, duration: 0, strongMagnitude: 0, weakMagnitude: 0 };
const nop = () => { };
function pad() {
    let L = null; try { L = navigator.getGamepads ? navigator.getGamepads() : null; } catch (e) { return null; }
    if (!L) return null;
    const m = /^pad(\d+)$/.exec(pads.dev || ''), p = m && L[+m[1]];
    if (p && p.vibrationActuator && p.vibrationActuator.playEffect) return p;
    if (p) return null;                                                 // (the player's own pad has no motors: never another one's)
    for (let i = 0; i < L.length; i++) if (L[i] && L[i].vibrationActuator && L[i].vibrationActuator.playEffect) return L[i];
    return null;
}
const viaPC = () => { const g = MyPC.gamepad; return !!(g && g.vibrate && g.vibrates && g.vibrates(pads.dev)); };
export function canRumble() { return viaPC() || !!pad(); }
export function buzz(strong, weak, ms) {
    if (!ctl.vib || km.on || !pads.np) return;
    const now = performance.now(), s = Math.max(strong, weak * 0.6);
    if (now < rumble.until && s <= rumble.cur) return;
    const pc = viaPC(), p = pc ? null : pad(); if (!pc && !p) return;
    FX.strongMagnitude = Math.max(0, Math.min(1, strong)); FX.weakMagnitude = Math.max(0, Math.min(1, weak)); FX.duration = Math.max(20, Math.min(600, ms));
    rumble.n++; rumble.strong = FX.strongMagnitude; rumble.weak = FX.weakMagnitude; rumble.ms = FX.duration; rumble.until = now + FX.duration; rumble.cur = s;
    if (pc) { MyPC.gamepad.vibrate(FX.strongMagnitude, FX.weakMagnitude, FX.duration, pads.dev); return; }
    try { const q = p.vibrationActuator.playEffect('dual-rumble', FX); if (q && q.catch) q.catch(nop); } catch (e) { /* refused: the page is not in front */ }
}
export function rumbleOff() { rumble.until = 0; if (viaPC()) { MyPC.gamepad.vibrate(0, 0, 0, pads.dev); return; } const p = pad(); try { if (p && p.vibrationActuator.reset) { const q = p.vibrationActuator.reset(); if (q && q.catch) q.catch(nop); } } catch (e) { } }
