// The clothes shop's screen (0.16.27): at the mirror (or the till) A / OK opens it. He stands before the mirror, the camera looks at
// him from it; the panel on the right lists the shop's range by category (tops, bottoms, shoes, traditional, hats, glasses,
// watches, phone cases), each item with its colours' swatch, its price or "Owned" / "Wearing". The item in focus is tried on him at
// once; A / OK buys it (the money, then it is his and he wears it) or wears what he owns; B / Back leaves (what he tried goes back,
// what he bought stays on). Remote: ▲ ▼ the items, ◀ ▶ the categories, CH + / CH − turns him. Controller: the D-pad, L / R the
// categories, A, B, X / Y turns him. Built once; only the list's rows are rebuilt on a category change.
import { CATS, COL, clo, cutOf, colOf, itemsOf, priceOf, wearItem, tryOn } from '../sim/clothes.js';

export const wd = { open: false, S: null, cat: 0, i: 0, items: [], rot: 0, ver: 0 };
let E = null, root = null, elShop, elSub, elMoney, elTabs, elCat, elList, elTry, elHint, rows = [], tabs = [], listY = 0;
function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
// the categories' glyphs (inline SVG paths, 24 x 24)
const GLY = [
    'M7 3 L3 6 L5 10 L7 9 L7 21 L17 21 L17 9 L19 10 L21 6 L17 3 Q12 6 7 3 Z',                       // a T-shirt
    'M7 3 L17 3 L18 21 L13.5 21 L12 9 L10.5 21 L6 21 Z',                                            // trousers
    'M3 14 L3 18 L21 18 Q21 14 16 13 L13 9 L9 9 L9 13 Z',                                           // a trainer
    'M9 2 L15 2 L16 6 L20 9 L18 22 L6 22 L4 9 L8 6 Z',                                              // a djellaba
    'M4 15 Q4 6 12 6 Q20 6 20 15 L23 16 L23 17 L4 17 Z',                                            // a cap
    'M2 10 L22 10 L22 12 L20 12 Q19 17 15 17 Q12 17 12 12 Q12 17 9 17 Q5 17 4 12 L2 12 Z',          // glasses
    'M9 2 L15 2 L15 6 Q18 7 18 12 Q18 17 15 18 L15 22 L9 22 L9 18 Q6 17 6 12 Q6 7 9 6 Z',           // a watch
    'M7 2 L17 2 Q19 2 19 4 L19 20 Q19 22 17 22 L7 22 Q5 22 5 20 L5 4 Q5 2 7 2 Z M14 4 A1.5 1.5 0 1 0 14 7 A1.5 1.5 0 1 0 14 4 Z'   // a phone
];
function build() {
    root = el('div', 'wd', null, document.body); root.id = 'wd';
    const head = el('div', 'wd-head', null, root);
    elShop = el('div', 'wd-shop', '', head); elSub = el('div', 'wd-sub', '', head); elMoney = el('div', 'wd-money', '', head);
    elTabs = el('div', 'wd-tabs', null, root);
    for (let k = 0; k < CATS.length; k++) {
        const b = el('div', 'wd-tab', null, elTabs);
        b.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + GLY[k] + '"/></svg>';
        tabs.push(b);
    }
    elCat = el('div', 'wd-cat', '', root);
    const box = el('div', 'wd-box', null, root); elList = el('div', 'wd-list', null, box);
    elTry = el('div', 'wd-try', '', document.body); elTry.id = 'wdtry';
    elHint = el('div', 'wd-hint', '', root);
}
function nameOf(id) { const t = E.t(), q = cutOf(id); return (t.cl_cut[q.id] || q.id) + ' · ' + (t.cl_c[colOf(id)] || colOf(id)); }
function swatch(id) {
    const q = cutOf(id), c = COL[colOf(id)], f = (v) => 'rgb(' + Math.round(v[0] * 255) + ',' + Math.round(v[1] * 255) + ',' + Math.round(v[2] * 255) + ')';
    const s = q.sec === 'white' ? COL.white : q.sec === 'auto' ? (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 < 0.35 ? COL.white : COL.navy) : null;
    return s ? 'linear-gradient(135deg,' + f(c) + ' 0 62%,' + f(s) + ' 62% 100%)' : f(c);
}
function fill() {
    const t = E.t();
    wd.items = itemsOf(wd.S, wd.cat); if (wd.i >= wd.items.length) wd.i = Math.max(0, wd.items.length - 1);
    elList.textContent = ''; rows = []; listY = 0;
    for (const id of wd.items) {
        const r = el('div', 'wd-row', null, elList), sw = el('i', 'wd-sw', null, r); sw.style.background = swatch(id);
        el('div', 'wd-n', nameOf(id), r); const v = el('div', 'wd-v', '', r); rows.push({ id, r, v });
    }
    if (!wd.items.length) el('div', 'wd-none', t.wd_none, elList);
    elCat.textContent = t.wd_cats[wd.cat] + '  ·  ' + wd.items.length;
    tabs.forEach((b, k) => { b.classList.toggle('on', k === wd.cat); b.classList.toggle('dim', !itemsOf(wd.S, k).length); });
    paint(true);
}
function paint(jump) {
    const t = E.t(), worn = clo.wear;
    for (let k = 0; k < rows.length; k++) {
        const R = rows[k], q = cutOf(R.id), wearing = worn[CATS[q.cat]] === R.id && !(q.cat <= 1 && worn.trad);
        R.r.classList.toggle('f', k === wd.i);
        R.r.classList.toggle('own', !!clo.own[R.id]);
        R.v.textContent = wearing ? t.wd_wearing : clo.own[R.id] ? t.wd_owned : E.money(priceOf(R.id, wd.S));
        R.v.className = 'wd-v' + (wearing ? ' wear' : clo.own[R.id] ? ' own' : E.cash() < priceOf(R.id, wd.S) ? ' poor' : '');
    }
    elMoney.textContent = E.money(E.cash());
    // the list scrolls whole rows (no CSS masks: the TV)
    const R = rows[wd.i]; if (R) { const rh = R.r.offsetHeight || 1, vis = Math.max(1, Math.floor((elList.parentNode.clientHeight || 1) / rh)), first = Math.max(0, Math.min(wd.i - Math.floor(vis / 2), rows.length - vis)); listY = first * rh; elList.style.transform = 'translateY(' + (-listY) + 'px)'; }
    const id = wd.items[wd.i];
    if (id) {
        const own = clo.own[id], p = priceOf(id, wd.S);
        elTry.innerHTML = ''; el('b', null, nameOf(id), elTry); el('span', null, own ? t.wd_owned : E.money(p), elTry);
        elHint.innerHTML = '<span class="k a">A</span> ' + (own ? (clo.wear[CATS[cutOf(id).cat]] === id && cutOf(id).cat >= 3 ? t.wd_off : t.wd_wear) : t.wd_buy) + '  ·  <span class="k b">B</span> ' + t.wd_leave + '  ·  ' + t.wd_keys;
    }
    if (jump !== false) E.apply(id ? tryOn(id) : clo.wear);
}
export function wdOpen(S, env) {
    E = env; if (!root) build();
    wd.open = true; wd.S = S; wd.rot = 0; wd.ver++;
    if (wd.cat >= CATS.length || !itemsOf(S, wd.cat).length) wd.cat = 0;
    const t = E.t(); elShop.textContent = E.shopName(S); elSub.textContent = t.wd_title;
    root.classList.add('on'); elTry.classList.add('on'); document.body.classList.add('wdOn');
    wd.i = Math.max(0, itemsOf(S, wd.cat).indexOf(clo.wear[CATS[wd.cat]]));
    fill(); E.sound('open');
}
export function wdClose() {
    if (!wd.open) return;
    wd.open = false; root.classList.remove('on'); elTry.classList.remove('on'); document.body.classList.remove('wdOn');
    E.apply(clo.wear); E.sound('back'); E.closed();
}
function confirm() {
    const id = wd.items[wd.i]; if (!id) return;
    const t = E.t();
    if (!clo.own[id]) {
        const p = priceOf(id, wd.S);
        if (E.cash() < p) { E.toast(t.wd_money); E.sound('back'); return; }
        E.pay(p, E.shopName(wd.S)); clo.own[id] = 1; wearItem(id); E.toast(t.wd_bought.replace('%s', nameOf(id))); E.sound('buy'); E.save();
    } else { wearItem(id); E.sound('ok'); E.save(); }
    paint(); E.apply(clo.wear);
}
export function wdInput(action) {
    if (!wd.open) return false;
    const n = wd.items.length;
    if (action === 'up' || action === 'down') { if (n) { wd.i = (wd.i + (action === 'down' ? 1 : n - 1)) % n; E.sound('tick'); paint(); } }
    else if (action === 'left' || action === 'right') { const rtl = document.documentElement.dir === 'rtl', d = (action === 'right') !== rtl ? 1 : -1; wd.cat = (wd.cat + d + CATS.length) % CATS.length; wd.i = Math.max(0, itemsOf(wd.S, wd.cat).indexOf(clo.wear[CATS[wd.cat]])); E.sound('tick'); fill(); }
    else if (action === 'confirm') confirm();
    else if (action === 'cancel' || action === 'menu') wdClose();
    else if (action === 'pageUp' || action === 'pageDown') wd.rot += action === 'pageUp' ? 0.6 : -0.6;
    return true;
}
// a controller's buttons (true: taken)
export function wdButton(i) {
    if (!wd.open) return false;
    if (i === 0) wdInput('confirm'); else if (i === 1) wdInput('cancel');
    else if (i === 12) wdInput('up'); else if (i === 13) wdInput('down');
    else if (i === 14 || i === 4) wdInput('left'); else if (i === 15 || i === 5) wdInput('right');
    else if (i === 2 || i === 3) wd.rot += i === 2 ? 0.6 : -0.6;
    else if (i === 9) wdClose();
    else return false;
    return true;
}
