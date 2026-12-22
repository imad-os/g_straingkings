// (0.72.0) "The graphics stopped": the device took the graphics chip back (a crash of its driver, too little memory, a TV app that
// needs it). Everything drawn is gone with it, so the game can only start again, from its save. Plain HTML over the canvas (it
// needs no chip); the remote's / a controller's up, down and OK, a finger or the mouse. main.js onCtxLost.
export const LOST = { open: false, sel: 0, el: null, b: null, light: null, env: null };
export function lostAsk(env) {
    if (LOST.open) return;
    const t = env.t; LOST.env = env; LOST.light = env.lighter();
    const e = LOST.el = document.createElement('div'); e.id = 'lost'; e.setAttribute('role', 'alertdialog');
    e.innerHTML = '<div class="lost-in"><b></b><span></span><div class="lost-b"></div></div>';
    e.querySelector('b').textContent = t.lost_t; e.querySelector('span').textContent = t.lost_d;
    const box = e.querySelector('.lost-b'), add = (l, s, L) => {
        const i = document.createElement('i'), n = LOST.b.length; i.setAttribute('role', 'button'); i.textContent = l;
        if (s) { const m = document.createElement('small'); m.textContent = s; i.appendChild(m); }
        i.onclick = () => { LOST.sel = n; go(L); }; LOST.b.push(i); i.__L = L; box.appendChild(i);
    };
    LOST.b = [];
    if (LOST.light) add(t.lost_light, env.name(LOST.light), LOST.light);
    add(LOST.light ? t.lost_same : t.lost_again, '', null);
    LOST.sel = LOST.light && env.away ? 1 : 0;                       // (gone while he was elsewhere: not the settings' fault)
    document.body.appendChild(e); LOST.open = true; focus();
    MyPC.announce(t.lost_t + '. ' + t.lost_d + ' ' + LOST.b[LOST.sel].textContent);
}
function focus() { LOST.b.forEach((B, k) => B.classList.toggle('f', k === LOST.sel)); }
function go(L) { if (!LOST.open) return; LOST.open = false; if (L) LOST.env.save(L); location.reload(); }
export function lostInput(a) {
    if (!LOST.open) return;
    if (a === 'confirm') { go(LOST.b[LOST.sel].__L); return; }
    const n = a === 'up' || a === 'left' ? Math.max(0, LOST.sel - 1) : a === 'down' || a === 'right' ? Math.min(LOST.b.length - 1, LOST.sel + 1) : LOST.sel;
    if (n !== LOST.sel) { LOST.sel = n; focus(); MyPC.announce(LOST.b[n].textContent); }
}
