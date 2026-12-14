// (0.41.0) the police command wheel (owner 2026-12-10: "the new commands must be in a wheel when pressing L"): held L on foot in
// the police career opens it, the right stick points at an order, letting go of L gives it (a tap without pointing = the old L).
// With the TV remote it opens from the Pause menu: ◀ ▶ choose, OK gives the order, Back closes. Orders: src/sim/cop.js CMDS.
import { CMDS } from '../sim/cop.js';
import { axis } from '../controls.js';   // (0.59.0: the right stick, or the mouse)

export const cw = { open: false, sel: 0, moved: false, mode: 'hold' };
let root = null, items = [], cap = null, sub = null, E = null;
// icons (24 x 24 paths): a raised palm, two hands up, a person down, cuffs, a magnifier, a barred door, a radio, two figures
const ICON = [
    'M12 2c.8 0 1.4.6 1.4 1.4V11h.9V4.6a1.4 1.4 0 1 1 2.8 0V12h.8V7.4a1.4 1.4 0 0 1 2.8 0V15c0 4-3 7-7 7-3 0-4.8-1.4-6.4-3.6L3.2 14a1.4 1.4 0 0 1 2.2-1.6l2.2 2.4V5a1.4 1.4 0 0 1 2.8 0v6h.2V3.4C10.6 2.6 11.2 2 12 2z',
    'M5 2l2 7h2l1-7h1v8h2V2h1l1 7h2l2-7h1l-2.5 10H17v10h-3v-7h-4v7H7V12H5.5L3 2z',
    'M2 16h14l3-3h3v4h-4l-2 2H2zM6 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
    'M7 6a6 6 0 1 1 0 12A6 6 0 0 1 7 6zm0 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm10-3a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM11 11h2v2h-2z',
    'M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
    'M4 2h16v20H4zm3 3v14h2V5zm4 0v14h2V5zm4 0v14h2V5z',
    'M9 2h2v4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h1zm0 7v3h6V9zm0 6v2h2v-2zm4 0v2h2v-2z',
    'M7 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm10 0a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM2 21v-6a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4 4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v6z',
    'M3 3h8v2H5v14h6v2H3zM14 7l5 5-5 5v-3H8v-4h6z',  // (0.47.0: Let go, an arrow out of a door)
    'M10 2h4v3h-4zM6 8l1.5-3h9L18 8h2a1 1 0 0 1 1 1v7h-2.2a2.5 2.5 0 0 1-4.6 0H9.8a2.5 2.5 0 0 1-4.6 0H3V9a1 1 0 0 1 1-1zm2.2-1L7.5 8h9l-.7-1zM7.5 15a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm9 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2z'   // (0.57.0: Send to station, a police car with its light)
];
function lbl(t, id) { return t['cw_' + id] || t['fx_cw_' + id] || id; }   // (0.47.0: Let go's label is in the new keys)
function el(tag, cls, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }
export function initCmdWheel(hud, env) {
    E = env;
    root = el('div', 'cwheel', hud); root.style.display = 'none';
    const ring = el('div', 'cw-ring', root);
    el('div', 'cw-bar', ring);
    const mid = el('div', 'cw-mid', ring); cap = el('b', null, mid); sub = el('span', null, mid);
    CMDS.forEach((id, i) => {
        const a = i / CMDS.length * Math.PI * 2, it = el('div', 'cw-it', ring);
        it.style.left = (50 + Math.sin(a) * 38) + '%'; it.style.top = (50 - Math.cos(a) * 38) + '%';
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24');
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICON[i]); s.appendChild(p); it.appendChild(s);
        const l = el('span', null, it); items.push([it, l]);
    });
    el('div', 'cw-hint', root);
}
function paint() {
    const t = E.t();
    items.forEach((x, i) => { x[1].textContent = lbl(t, CMDS[i]); x[0].classList.toggle('f', i === cw.sel); x[0].classList.toggle('dim', !E.can(CMDS[i])); });
    cap.textContent = lbl(t, CMDS[cw.sel]); sub.textContent = t.cw_title;
    root.lastChild.textContent = cw.mode === 'hold' ? t.cw_hint : t.fx_cwHint || '◀ ▶  ·  OK  ·  Back';   // (0.47.0: in the player's language)
}
export function openCmdWheel(mode) { if (!root) return false; cw.open = true; cw.mode = mode || 'hold'; cw.moved = false; root.style.display = ''; paint(); return true; }
// close; give = give the order pointed at
export function closeCmdWheel(give) { if (!cw.open) return ''; cw.open = false; root.style.display = 'none'; return give ? CMDS[cw.sel] : ''; }
// the right stick (each frame while held open)
export function cmdWheelStick() {
    if (!cw.open) return;
    const x = axis(2), y = axis(3); if (x * x + y * y < 0.3) return;
    let a = Math.atan2(x, -y); if (a < 0) a += Math.PI * 2;
    const k = Math.round(a / (Math.PI * 2 / CMDS.length)) % CMDS.length;
    if (k !== cw.sel || !cw.moved) { cw.sel = k; cw.moved = true; paint(); }
}
// the remote / D-pad while open: an order id when given, '' when only moved or closed
export function cmdWheelInput(action) {
    const rtl = document.documentElement.dir === 'rtl', n = CMDS.length;
    if (action === 'left' || action === 'right' || action === 'up' || action === 'down') { const d = (action === 'right' || action === 'down') !== rtl ? 1 : -1; cw.sel = (cw.sel + d + n) % n; cw.moved = true; paint(); return ''; }
    if (action === 'confirm') return closeCmdWheel(true);
    closeCmdWheel(false); return '';
}
export function cmdWheelPaint() { if (cw.open) paint(); }
