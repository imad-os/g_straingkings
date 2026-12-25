// (0.88.0, Act 3's last mission) A choice on the screen: two ways side by side. ◀ ▶ (the remote's arrows, a controller's D-pad or left stick) picks one, A / OK takes it.
// No way round it and no clock: B / Back does nothing here. Built once; the mission asks choice.done (-1: not yet, 0 / 1: which).
export const choice = { open: false, sel: -1, done: -1, armed: false, t: 0 };
let E = null, root = null, elT = null, elH = null, cards = [];
function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
export function choiceSetup(env) { E = env; }                          // { t(): the strings, btn(text), sound(kind) }
function build() {
    root = el('div', 'chc', null, document.body); elT = el('div', 'chc-t', '', root);
    const row = el('div', 'chc-r', null, root);
    for (let i = 0; i < 2; i++) { const c = el('div', 'chc-c', null, row); el('i', null, i ? '▶' : '◀', c); el('b', null, '', c); el('span', null, '', c); cards.push(c); }
    elH = el('div', 'chc-h', '', root);
}
export function choiceOpen(title, rows) {
    if (!root) build();
    choice.open = true; choice.done = -1; choice.sel = -1; choice.armed = false; choice.t = 0; elT.textContent = title; elH.textContent = E.btn(E.t().ch_hint);
    for (let i = 0; i < 2; i++) { cards[i].children[1].textContent = rows[i][0]; cards[i].children[2].textContent = rows[i][1]; }
    paint(); root.classList.add('on'); document.body.classList.add('safeOn');
}
export function choiceClose() { choice.open = false; if (root) root.classList.remove('on'); document.body.classList.remove('safeOn'); }
function paint() { for (let i = 0; i < 2; i++) cards[i].className = 'chc-c' + (choice.sel === i ? ' on' : choice.sel < 0 ? '' : ' off'); }
function pick(i) { if (choice.done >= 0 || choice.sel === i) return; choice.sel = i; E.sound('tick'); paint(); }
function take() { if (choice.done >= 0 || choice.sel < 0 || choice.t < 0.6) return; choice.done = choice.sel; E.sound('ok'); cards[choice.sel].className = 'chc-c on took'; const o = root; setTimeout(() => { if (choice.done >= 0 && root === o) choiceClose(); }, 900); }
// the remote / keyboard
export function choiceInput(a) { if (!choice.open) return false; if (a === 'left') pick(0); else if (a === 'right') pick(1); else if (a === 'confirm') take(); return true; }
// a controller's press
export function choiceButton(i) { if (!choice.open) return false; if (i === 14) pick(0); else if (i === 15) pick(1); else if (i === 0) take(); return true; }
// each step: the left stick (0 in the middle first: it is at the wheel when the question comes)
export function choiceStep(dt, x) {
    if (!choice.open) return; choice.t += dt;
    if (Math.abs(x) < 0.3) choice.armed = true; else if (choice.armed && Math.abs(x) > 0.6) { choice.armed = false; pick(x < 0 ? 0 : 1); }
}
