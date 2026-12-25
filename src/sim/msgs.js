// WhatUp's threads (0.10.2, docs/phone_funcs.md 5): who wrote what, kept short. Messages are keys (the story's own lines,
// src/i18n-phone.js texts) with their values, never sentences, so they read in the player's language whenever they are shown.
// Written by main.js on real events (a mission passed: its giver's last line; the next mission: a call, the briefing with
// the place; a car on the export list; a business's safe full; a fight won; the police lost). A call rings for 18 s.
// Saved with the phone: at most 12 messages a contact.
export const wu = { th: {}, order: [], call: null, ver: 0, seen: {} };   // seen: contact -> messages read
export function wuAdd(who, m) {
    const L = wu.th[who] || (wu.th[who] = []); L.push(m); if (L.length > 12) { const cut = L.length - 12; L.splice(0, cut); if (wu.seen[who]) wu.seen[who] = Math.max(0, wu.seen[who] - cut); }   // (0.47.0: the read count follows the trimmed thread, so new messages count as unread)
    const i = wu.order.indexOf(who); if (i >= 0) wu.order.splice(i, 1); wu.order.unshift(who);
    wu.ver++;
}
export function wuUnread(who) { const L = wu.th[who]; if (!L) return 0; let n = 0; for (let i = (wu.seen[who] || 0); i < L.length; i++) if (!L[i].me) n++; return n; }
export function wuRead(who) { const L = wu.th[who]; wu.seen[who] = L ? L.length : 0; }
export function wuCall(who, i, sec) { wu.call = { who, i, t: sec, rang: false }; wu.ver++; }
export function wuSaveData() { return { th: wu.th, o: wu.order, s: wu.seen }; }
export function wuLoad(o) {
    if (!o || typeof o !== 'object' || !o.th) return;
    if (o.th.hamza && !o.th.anouar) { o.th.anouar = o.th.hamza; delete o.th.hamza; if (Array.isArray(o.o)) o.o = o.o.map(k => k === 'hamza' ? 'anouar' : k); if (o.s && o.s.hamza !== undefined) { o.s.anouar = o.s.hamza; delete o.s.hamza; } }      // (0.86.0: the helper of Act 2, renamed: src/sim/memory.js)
    wu.th = {}; for (const k in o.th) if (Array.isArray(o.th[k])) wu.th[k] = o.th[k].filter(m => m && typeof m.k === 'string').slice(-12);
    wu.order = Array.isArray(o.o) ? o.o.filter(k => wu.th[k]) : Object.keys(wu.th); wu.seen = o.s && typeof o.s === 'object' ? o.s : {}; wu.ver++;
}
