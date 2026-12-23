// (step 9 of docs/XBOX_TV_PLAN.md: "put down in 20 places picked at random, names hidden, he knows the district in at least 16") Developer tools > Do I know this place?
// Twenty streets of Tangier picked at random, every name of the game off the screen; he walks about, answers, then sees the name and says if that was it. The result is shown and sent
// ('know'): the places he did not know are the ones to work on. While it runs his own place is kept (main.js: the save, and he is put back at the end).
export const KNOW = { on: false, ask: 0, i: 0, spots: [], rows: [], sel: 0, el: null, b: [], tip: null, opts: null, n: 20 };
let E = null;
// env: t(), spots(n) -> [[x, z, heading]...], go(x, z, h), name(x, z) -> 'street · district', sound(id), end(rows, all)
export function knowStart(env) {
    E = env; KNOW.spots = E.spots(KNOW.n); if (!KNOW.spots.length) return false;
    KNOW.on = true; KNOW.i = 0; KNOW.rows = []; document.body.classList.add('knowOn');
    if (!KNOW.el) {
        const e = KNOW.el = document.createElement('div'); e.id = 'knowq'; e.className = 'ageq'; e.innerHTML = '<div class="ageq-in"><b></b><span></span><div class="ageq-b"><i></i><i></i><i></i></div></div>'; document.body.appendChild(e);
        KNOW.b = Array.from(e.querySelectorAll('.ageq-b i')); KNOW.b.forEach((B, k) => { B.onclick = () => { KNOW.sel = k; knowInput('confirm'); }; });
        KNOW.tip = document.createElement('div'); KNOW.tip.id = 'knowt'; document.body.appendChild(KNOW.tip);
    }
    next(); return true;
}
function next() { const p = KNOW.spots[KNOW.i]; close(); E.go(p[0], p[1], p[2]); KNOW.tip.textContent = E.t().kn_tip.replace('%a', KNOW.i + 1).replace('%b', KNOW.spots.length); KNOW.tip.style.display = 'block'; }
function close() { KNOW.ask = 0; KNOW.el.style.display = 'none'; }
function panel(ask, title, text, opts) {
    KNOW.ask = ask; KNOW.sel = 0; KNOW.opts = opts; KNOW.el.querySelector('b').textContent = title; KNOW.el.querySelector('span').textContent = text; KNOW.tip.style.display = 'none';
    KNOW.b.forEach((B, k) => { B.style.display = opts[k] ? 'block' : 'none'; B.textContent = opts[k] ? opts[k][0] : ''; }); KNOW.el.style.display = 'flex'; focus();
}
function focus() { KNOW.b.forEach((B, k) => B.classList.toggle('f', k === KNOW.sel)); }
function answer(r) { const p = KNOW.spots[KNOW.i]; KNOW.rows.push({ x: Math.round(p[0]), z: Math.round(p[1]), name: E.name(p[0], p[1]), r }); if (++KNOW.i >= KNOW.spots.length) finish(); else next(); }
function finish() {
    const t = E.t(), ok = KNOW.rows.filter(r => r.r === 2).length, no = KNOW.rows.filter(r => r.r < 2).map(r => r.name); E.end(KNOW.rows, KNOW.i >= KNOW.spots.length);
    panel(3, t.kn_score.replace('%a', ok).replace('%b', KNOW.rows.length), no.length ? t.kn_missed + ' ' + no.join(' / ') : t.kn_all, [[t.b_close, stop]]);
}
function stop() { close(); KNOW.tip.style.display = 'none'; KNOW.on = false; document.body.classList.remove('knowOn'); E.back(); }
// 'open' = he wants to answer; the arrows and OK inside the question; Back closes the question (he looks round a little more)
export function knowInput(a) {
    const t = E.t(), p = KNOW.spots[KNOW.i];
    if (!KNOW.ask) { if (a === 'confirm' || a === 'cancel' || a === 'open') { E.sound('ok'); panel(1, t.kn_q, t.kn_qd, [[t.kn_yes, () => panel(2, E.name(p[0], p[1]), t.kn_was, [[t.kn_right, () => answer(2)], [t.kn_wrong, () => answer(1)]])], [t.kn_no, () => panel(2, E.name(p[0], p[1]), t.kn_real, [[t.kn_next, () => answer(0)]])], [t.kn_stop, () => (KNOW.rows.length ? finish() : stop())]]); } return; }
    const n = KNOW.opts.length;
    if (a === 'up' || a === 'left') { KNOW.sel = (KNOW.sel + n - 1) % n; focus(); E.sound('select'); } else if (a === 'down' || a === 'right') { KNOW.sel = (KNOW.sel + 1) % n; focus(); E.sound('select'); }
    else if (a === 'confirm') { E.sound('ok'); KNOW.opts[KNOW.sel][1](); } else if (a === 'cancel' && KNOW.ask === 1) { close(); KNOW.tip.style.display = 'block'; } else if (a === 'cancel' && KNOW.ask === 3) stop();
}
