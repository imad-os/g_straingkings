// The safe (0.17.0, Act 2's heists): a combination dial on the screen. ◀ ▶ (the remote's arrows, a controller's D-pad or left
// stick, held = faster) turn it; the closer it is to the next number the more the notch glows and the dial clicks (a stronger
// click on the number itself); A / OK sets the number. Right: it fills its slot and the next one starts; wrong: the slot shakes
// red and a wrong try counts (three = the alarm, the mission decides). B / Back steps away (the safe stays as it is).
// Built once; open = the numbers and the dial redrawn only when they change (a CSS transform turns the dial).
export const safe = { open: false, code: [], k: 0, pos: 0, wrong: 0, done: 0, v: 0, held: 0, ver: 0 };
let E = null, root = null, dial = null, slots = [], elHint, elTitle, elWrong, glow = null, lastTick = -1;
function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }

export function safeSetup(env) { E = env; }   // { t(): the strings, sound(kind) }
function build() {
    root = el('div', 'sf', null, document.body); root.id = 'sf';
    elTitle = el('div', 'sf-t', '', root);
    const box = el('div', 'sf-box', null, root);
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '-110 -110 220 220'); svg.classList.add('sf-svg'); box.appendChild(svg);
    const ring = document.createElementNS(NS, 'circle'); ring.setAttribute('r', '104'); ring.setAttribute('class', 'sf-ring'); svg.appendChild(ring);
    dial = document.createElementNS(NS, 'g'); dial.setAttribute('class', 'sf-dial'); svg.appendChild(dial);
    const face = document.createElementNS(NS, 'circle'); face.setAttribute('r', '92'); face.setAttribute('class', 'sf-face'); dial.appendChild(face);
    for (let i = 0; i < 100; i++) {                            // ticks: every number, longer every 5, a figure every 10
        const a = i / 100 * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a), l = i % 10 === 0 ? 14 : i % 5 === 0 ? 9 : 5;
        const ln = document.createElementNS(NS, 'line'); ln.setAttribute('x1', (s * 90).toFixed(1)); ln.setAttribute('y1', (c * 90).toFixed(1));
        ln.setAttribute('x2', (s * (90 - l)).toFixed(1)); ln.setAttribute('y2', (c * (90 - l)).toFixed(1)); ln.setAttribute('class', i % 10 === 0 ? 'sf-tk big' : 'sf-tk'); dial.appendChild(ln);
        if (i % 10 === 0) { const tx = document.createElementNS(NS, 'text'); tx.setAttribute('x', (s * 64).toFixed(1)); tx.setAttribute('y', (c * 64 + 5).toFixed(1)); tx.setAttribute('class', 'sf-n'); tx.textContent = String(i); dial.appendChild(tx); }
    }
    const hub = document.createElementNS(NS, 'circle'); hub.setAttribute('r', '26'); hub.setAttribute('class', 'sf-hub'); dial.appendChild(hub);
    const grip = document.createElementNS(NS, 'rect'); grip.setAttribute('x', '-6'); grip.setAttribute('y', '-24'); grip.setAttribute('width', '12'); grip.setAttribute('height', '48'); grip.setAttribute('rx', '5'); grip.setAttribute('class', 'sf-grip'); dial.appendChild(grip);
    glow = document.createElementNS(NS, 'path'); glow.setAttribute('d', 'M -9 -109 L 9 -109 L 0 -95 Z'); glow.setAttribute('class', 'sf-mark'); svg.appendChild(glow);
    const sl = el('div', 'sf-slots', null, root);
    for (let i = 0; i < 4; i++) slots.push(el('div', 'sf-slot', '', sl));
    elWrong = el('div', 'sf-wrong', '', root);
    elHint = el('div', 'sf-hint', '', root);
}
export function safeOpen(code) {
    if (!root) build();
    safe.code = code.slice(); safe.k = 0; safe.wrong = 0; safe.done = 0; safe.open = true; safe.v = 0; safe.ver++;
    const t = E.t(); elTitle.textContent = t.sf_title; elHint.textContent = t.sf_hint;
    for (let i = 0; i < 4; i++) { slots[i].style.display = i < code.length ? '' : 'none'; slots[i].textContent = '—'; slots[i].className = 'sf-slot'; }
    slots[0].classList.add('now'); elWrong.textContent = '';
    root.classList.add('on'); document.body.classList.add('safeOn'); paint();
}
export function safeClose() { safe.open = false; if (root) root.classList.remove('on'); document.body.classList.remove('safeOn'); }
function num() { return ((Math.round(safe.pos) % 100) + 100) % 100; }
function paint() {
    dial.setAttribute('transform', 'rotate(' + (-safe.pos * 3.6).toFixed(2) + ')');
    const d = Math.abs(((num() - safe.code[safe.k] + 150) % 100) - 50), near = Math.max(0, 1 - d / 12);   // how close to the number
    glow.style.opacity = (0.25 + 0.75 * near * near).toFixed(2);
    glow.style.fill = d === 0 ? '#7dffb0' : '';
}
function turn(d) {
    if (safe.done || safe.k >= safe.code.length) return;
    const before = num(); safe.pos += d; const now = num();
    if (now !== before && now !== lastTick) { lastTick = now; const dd = Math.abs(((now - safe.code[safe.k] + 150) % 100) - 50); E.sound(dd === 0 ? 'click' : dd < 4 ? 'tick' : 'none'); }
    paint();
}
function set() {
    if (safe.done || safe.k >= safe.code.length) return;          // (open: waiting to close)
    const t = E.t();
    if (num() === safe.code[safe.k]) {
        slots[safe.k].textContent = String(num()).padStart(2, '0'); slots[safe.k].className = 'sf-slot ok'; E.sound('ok');
        safe.k++;
        if (safe.k >= safe.code.length) { safe.done = 1; elHint.textContent = t.sf_open; closeSoon(); return; }   // (0.47.0: closeSoon, not a reopened safe)
        slots[safe.k].classList.add('now');
    } else {
        safe.wrong++; E.sound('bad'); const s = slots[safe.k]; s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake');
        elWrong.textContent = t.sf_wrong.replace('%n', safe.wrong);
        if (safe.wrong >= 3) { safe.done = -1; closeSoon(); }   // (0.47.0: closed after the shake, so the mission sees the alarm; it froze open)
    }
}
// (0.47.0) close 700 ms later, unless the safe was closed and opened again meanwhile (safeOpen bumps ver)
function closeSoon() { const v = safe.ver; setTimeout(() => { if (safe.ver === v && safe.open) safeClose(); }, 700); }
// the remote's actions (and the keyboard): arrows turn a step, OK sets, Back steps away
export function safeInput(a) {
    if (!safe.open) return false;
    const rtl = document.documentElement.dir === 'rtl';
    if (a === 'left' || a === 'right') turn((a === 'right') !== rtl ? 1 : -1);
    else if (a === 'up' || a === 'down') turn(a === 'up' ? 5 : -5);
    else if (a === 'confirm') set();
    else if (a === 'cancel' || a === 'menu') { if (!safe.done) safe.done = -2; safeClose(); }   // (0.47.0: an alarm or an open safe is kept)
    return true;
}
// a controller: the D-pad steps, A sets, B steps away; the left stick turns continuously (safeStep)
export function safeButton(i) {
    if (!safe.open) return false;
    if (i === 14) safeInput('left'); else if (i === 15) safeInput('right'); else if (i === 12) safeInput('up'); else if (i === 13) safeInput('down');
    else if (i === 0) safeInput('confirm'); else if (i === 1) safeInput('cancel');
    return true;
}
export function safeStep(dt, stick) {
    if (!safe.open || !stick) { safe.held = 0; return; }
    safe.held += dt; const sp = (Math.abs(stick) > 0.85 ? 26 : 9) * stick;   // numbers a second
    turn(sp * dt);
}
