// (0.35.0, owner 2026-12-07: "on-display data like drones: battery and distance and speed, the range with warnings when it
// nears the limit") The transmitter's screen while he flies one of the toys: battery, signal, distance against the range,
// speed, height, and a warning across the top. Built once; written only where a value changed (called 5 times a second).
let root = null, warn = null, E = {}, was = {};
function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
function row(k, bar) {
    const r = el('div', 'rh-row', null, root), l = el('span', null, '', r), v = el('b', null, '', r), f = bar ? el('i', null, null, el('u', null, null, r)) : null;
    E[k] = { r, l, v, f };
}
function build() {
    root = el('div', 'rh', null, document.body); E.name = el('div', 'rh-name', '', root);
    E.mode = el('div', 'rh-mode', null, root); el('i', null, '▲', E.mode); E.modeT = el('b', null, '', E.mode);   // (0.45.3 the fly mode, ▲ changes it)
    row('bat', true); row('sig', true); row('dist', true); row('spd'); row('alt');
    warn = el('div', 'rh-warn', '', document.body);
}
function set(k, text) { if (was[k] !== text) { was[k] = text; E[k].v.textContent = text; } }
function bar(k, share, cls) {
    const q = Math.round(Math.max(0, Math.min(1, share)) * 100);
    if (was[k + 'b'] !== q) { was[k + 'b'] = q; E[k].f.style.transform = 'scaleX(' + q / 100 + ')'; }
    if (was[k + 'c'] !== cls) { was[k + 'c'] = cls; E[k].r.className = 'rh-row ' + cls; }
}
// d: { t, name, mode (0 none: the car, 1 stabilised, 2 manual), bat 0..100, dist, range, kmh, alt (null: it does not fly), warn: '' or the text, bad: how bad (1 / 2) }
export function rchud(d) {
    if (!root) build();
    if (was.on !== true) { was = { on: true }; root.classList.add('on'); document.body.classList.add('rcOn');
        E.name.textContent = d.name; for (const k of ['bat', 'sig', 'dist', 'spd', 'alt']) E[k].l.textContent = d.t['rh_' + k]; }
    if (was.mode !== d.mode) { was.mode = d.mode; E.mode.style.display = d.mode ? '' : 'none'; E.mode.className = 'rh-mode' + (d.mode === 2 ? ' man' : '');
        if (d.mode) E.modeT.textContent = d.mode === 2 ? d.t.pl_manual : d.t.pl_stab; }
    const far = d.dist / d.range, sig = far < 0.5 ? 1 : Math.max(0.05, 1 - (far - 0.5) * 1.9);
    set('bat', Math.ceil(d.bat) + '%'); bar('bat', d.bat / 100, d.bat < 10 ? 'bad' : d.bat < 25 ? 'low' : '');
    set('sig', Math.round(sig * 100) + '%'); bar('sig', sig, far > 0.92 ? 'bad' : far > 0.8 ? 'low' : '');
    set('dist', Math.round(d.dist) + ' / ' + d.range + ' ' + d.t.hc_m); bar('dist', far, far > 0.92 ? 'bad' : far > 0.8 ? 'low' : '');
    set('spd', d.kmh + ' ' + d.t.kmh);
    if (was.air !== (d.alt !== null)) { was.air = d.alt !== null; E.alt.r.style.display = was.air ? '' : 'none'; }
    if (d.alt !== null) set('alt', d.alt + ' ' + d.t.hc_m);
    if (was.w !== d.warn) { was.w = d.warn; warn.textContent = d.warn; warn.className = 'rh-warn' + (d.warn ? ' on' + (d.bad > 1 ? ' bad' : '') : ''); }
}
export function rchudOff() {
    if (!was.on) return;
    was = {}; root.classList.remove('on'); warn.className = 'rh-warn'; document.body.classList.remove('rcOn');
}
