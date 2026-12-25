// The story's people remember him between sessions (0.16.13, todo item 7: "story characters who remember him between sessions").
// One small record per character he has worked with (Mourad, Yassine, Ilyas, Tarik, Nadia, Benali, Driss...): trust -9..9, the
// missions done with them, the ones that went wrong, the times one of theirs got hurt on his watch, the last thing that
// happened (pass / fail / down) and in which mission, and when (real minutes). Kept in the autosave (`mm`, ~40 bytes a person).
//
// It shows in two places: when a new session starts after a real break (an hour or more), the one with the strongest memory
// writes to him on WhatUp about it ("You disappeared after The Port. Good work that day. Call me." / "%d days and not a word");
// and when a mission starts, its giver says a line from what they remember of him, under the mission's title. No allocation
// per frame: everything happens on a mission's start / end or once at the start of a session.
export const mem = { ch: {}, last: 0, gap: 0, greeted: false };
const now = () => Math.floor(Date.now() / 60000);
function rec(id) { return mem.ch[id] || (mem.ch[id] = { t: 0, n: 0, f: 0, h: 0, k: '', q: '', d: 0 }); }
// the one who gives a mission: its first speaker who is not him; the others: its friendly actors
export function giverOf(M) { if (!M || !M.steps) return ''; for (const S of M.steps) if (S[0] === 'say' && S[1] !== 'rayan') return S[1]; return ''; }
function crewOf(M) {
    const out = [], g = giverOf(M); if (g) out.push(g);
    for (const S of M.steps) if (S[0] === 'actor' && S[5] !== 'enemy' && typeof S[1] === 'string' && out.indexOf(S[1]) < 0 && /^[a-z]+$/.test(S[1])) out.push(S[1]);
    return out;
}
export function memPass(M) {
    const C = crewOf(M), d = now();
    for (const id of C) { const r = rec(id); r.t = Math.min(9, r.t + 1); r.n++; r.k = 'pass'; r.q = M.id; r.d = d; }
}
export function memFail(M, why) {
    const g = giverOf(M); if (!g) return;
    const r = rec(g); r.f++; r.q = M.id; r.d = now();
    if (why === 'friendDown') { r.h++; r.t = Math.max(-9, r.t - 2); r.k = 'down'; } else { r.t = Math.max(-9, r.t - 1); r.k = 'fail'; }
}
// a mission starts: what its giver says first, from memory: [kind, mission id of the memory] or null (nothing to say yet)
export function memLine(M) {
    const g = giverOf(M), r = g && mem.ch[g]; if (!r || !r.k) return null;
    const days = Math.floor((now() - r.d) / 1440);
    if (days >= 2) return ['back', r.q, days, g];
    if (r.k === 'down') return ['down', r.q, 0, g];
    if (r.k === 'fail') return ['fail', r.q, 0, g];
    if (r.t >= 3 && r.q !== M.id) return ['pass', r.q, 0, g];
    return null;
}
// a new session after a break: who writes to him, about what: { who, kind, q, days } or null
export function memGreeting() {
    if (mem.greeted || mem.gap < 60) return null;
    mem.greeted = true;
    let best = null, bs = 0;
    for (const id in mem.ch) {
        const r = mem.ch[id]; if (!r.k) continue;
        const s = Math.abs(r.t) + r.n * 0.5 + r.h * 2 + (r.k !== 'pass' ? 2 : 0) - (now() - r.d) / 14400;   // (the strongest, the most recent)
        if (s > bs) { bs = s; best = id; }
    }
    if (!best) return null;
    const r = mem.ch[best], days = Math.floor(mem.gap / 1440);
    return { who: best, kind: days >= 3 && r.k === 'pass' ? 'gap' : r.k, q: r.q, days };
}
export function memSave() {
    const c = {}; for (const id in mem.ch) { const r = mem.ch[id]; c[id] = [r.t, r.n, r.f, r.h, r.k, r.q, r.d]; }
    return { l: now(), c };
}
// (0.86.0: Act 2's helper is Anouar; he was a second Hamza, whose namesake dies in m14, and saves of before know him by that id)
export function memLoad(o) {
    mem.ch = {}; mem.greeted = false; mem.gap = 0;
    if (!o || typeof o !== 'object' || !o.c) return;
    for (const id in o.c) { const a = o.c[id]; if (!Array.isArray(a) || !/^[a-z]+$/.test(id)) continue; mem.ch[id === 'hamza' ? 'anouar' : id] = { t: a[0] | 0, n: a[1] | 0, f: a[2] | 0, h: a[3] | 0, k: typeof a[4] === 'string' ? a[4] : '', q: typeof a[5] === 'string' ? a[5] : '', d: a[6] | 0 }; }
    mem.last = o.l | 0; mem.gap = mem.last ? Math.max(0, now() - mem.last) : 0;
}
export function memReset() { mem.ch = {}; mem.gap = 0; mem.greeted = true; }
