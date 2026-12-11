// Snapmatic's feed (0.10.2, docs/phone_funcs.md 6): posts by a dozen made-up accounts, written from what really happens in the
// city (the police radio's events, the weather turning, his businesses, the ring, the races) and, once a game hour, from the
// time of day at a real place. A small grammar (src/i18n-phone.js sn_t.*) in four languages, the place named at posting
// time; never his name. Likes grow with time, two comments each, follow and like by the player. Saved: the last 25 posts.
export const ACC = [
    { h: '@tanja.nights', n: 'Tanja Nights', k: ['night', 'chase', 'heli', 'shots', 'ring'] }, { h: '@corniche.runner', n: 'Salma R.', k: ['morning', 'clear', 'sunset', 'crash', 'traffic'] },
    { h: '@medina.eats', n: 'Medina Eats', k: ['morning', 'noon', 'cafe', 'rain'] }, { h: '@strait.spotter', n: 'Strait Spotter', k: ['clear', 'fog', 'wind', 'sunset'] },
    { h: '@kasbah.cam', n: 'Kasbah Cam', k: ['sunset', 'night', 'heli', 'fog'] }, { h: '@rue.de.fes', n: 'Rue de Fès Daily', k: ['traffic', 'block', 'quiet', 'noon'] },
    { h: '@taxi.bleu', n: 'Karim Taxi', k: ['traffic', 'block', 'crash', 'rain', 'chase'] }, { h: '@boukhalef.life', n: 'Boukhalef Life', k: ['noon', 'wind', 'quiet', 'race'] },
    { h: '@marchan.view', n: 'Marchan View', k: ['sunset', 'clear', 'shots', 'quiet'] }, { h: '@hafa.tea', n: 'Café Hafa Fan', k: ['morning', 'sunset', 'cafe', 'wind'] },
    { h: '@tanger.alerts', n: 'Tanger Alerts', k: ['chase', 'heli', 'block', 'shots', 'crash'] }, { h: '@ring.side', n: 'Ringside 212', k: ['ring', 'race', 'night'] }
];
// (0.14.0) his own account: his photos posted from the phone's gallery (P.u = -1, P.ph = the photo's id)
export const ME = { h: '@rayan.tng', n: 'Rayan', k: [] };
export function accOf(u) { return u < 0 ? ME : ACC[u]; }
export const sn = { posts: [], follow: {}, liked: {}, ver: 0, q: [], lastK: {}, hour: -1 };
let seed = 7;
function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
// a post of kind k at (x, z), placed in pending for delay seconds (a witness takes a moment to post)
export function snQueue(k, x, z, place, delay, now) {
    if (sn.lastK[k] && now - sn.lastK[k] < 90) return;              // (one post of a kind a minute and a half: no flood)
    sn.lastK[k] = now; sn.q.push({ k, x, z, p: place, at: now + delay });
}
export function snStep(now) {
    for (let i = sn.q.length - 1; i >= 0; i--) {
        const q = sn.q[i]; if (q.at > now) continue; sn.q.splice(i, 1);
        let u = 0, tries = 0; do { u = Math.floor(rnd() * ACC.length); } while (ACC[u].k.indexOf(q.k) < 0 && ++tries < 40);
        const c0 = Math.floor(rnd() * 10), c1 = (c0 + 1 + Math.floor(rnd() * 8)) % 10;
        sn.posts.unshift({ u, k: q.k, p: q.p, x: q.x, z: q.z, t: now, lk: 3 + Math.floor(rnd() * 40), rate: 0.03 + rnd() * 0.25, c: [c0, c1] });
        if (sn.posts.length > 25) sn.posts.length = 25;
        sn.ver++; sn.fresh = sn.posts[0];
    }
}
export function likesOf(P, now) { return P.lk + Math.min(4000, Math.floor(Math.max(0, now - P.t) * P.rate)) + (sn.liked[P.t + ':' + P.u] ? 1 : 0); }
export function snSaveData(now) { return { p: sn.posts.map(P => ({ u: P.u, k: P.k, p: P.p, x: Math.round(P.x), z: Math.round(P.z), a: Math.round(now - P.t), lk: P.lk, r: P.rate, c: P.c, ph: P.ph, m: sn.liked[P.t + ':' + P.u] ? 1 : undefined })), f: sn.follow }; }   // (0.47.0 m: liked by him, kept with the post: its key is its time, which a load moves)
// (0.14.0) he posts one of his photos: liked over time like the others
export function snPost(ph, place, x, z, now) { const c0 = Math.floor(rnd() * 10), c1 = (c0 + 1 + Math.floor(rnd() * 8)) % 10; sn.posts.unshift({ u: -1, k: 'photo', p: place, x, z, t: now, lk: 1 + Math.floor(rnd() * 6), rate: 0.08 + rnd() * 0.3, c: [c0, c1], ph }); if (sn.posts.length > 25) sn.posts.length = 25; sn.ver++; }
export function snLoad(o, now) {
    if (!o || typeof o !== 'object') return;
    sn.posts = Array.isArray(o.p) ? o.p.filter(P => P && (ACC[P.u] || P.u === -1) && typeof P.k === 'string').slice(0, 25).map(P => ({ u: P.u, k: P.k, p: String(P.p || ''), x: +P.x || 0, z: +P.z || 0, t: now - (+P.a || 0) - 600, lk: +P.lk || 5, rate: +P.r || 0.05, c: Array.isArray(P.c) ? P.c : [0, 1], ph: P.ph | 0 })) : [];
    sn.liked = {}; if (Array.isArray(o.p)) for (let i = 0, j = 0; i < o.p.length && j < sn.posts.length; i++) { const P = o.p[i]; if (!(P && (ACC[P.u] || P.u === -1) && typeof P.k === 'string')) continue; if (P.m) sn.liked[sn.posts[j].t + ':' + sn.posts[j].u] = true; j++; }   // (0.47.0: his likes again, on the posts' new keys)
    sn.follow = o.f && typeof o.f === 'object' ? o.f : {}; sn.ver++;
}
