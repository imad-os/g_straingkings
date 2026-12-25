// todo 3 (0.16.7, smarter people): people with each other. Friends walk side by side; two who know each other greet and chat
// face to face; two short-tempered ones argue (a shove, raised voices) and the people near stop to watch; then each goes on.
// Forced cases (two brought together) and the counts over a minute and a half of an ordinary street. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/social.mjs <out folder>
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.talk.first = 1e9; });
await page.waitForTimeout(2000);
// two walkers brought face to face 1.5 m apart, 6 m in front of him (minds set for the case)
const bring = (set) => page.evaluate((set) => { const K = window.SK, p = K.player, all = K.crowd.list.slice(0, K.crowd.active), L = all.filter(P => P.on && !P.stand && !P.seatArr && P.free <= 0 && P.chat <= 0 && !P.lead && !all.some(Q => Q.lead === P));   // (two walking alone)
    if (L.length < 2) return null; const A = L[0], B = L[1];
    for (const P of K.crowd.list) if (P.on) P.socT = 1e9;           // (only these two this time)
    const hx = Math.sin(p.h), hz = Math.cos(p.h), cx = p.x + hx * 6, cz = p.z + hz * 6;
    A.rx = A.x = cx - hz * 0.75; A.rz = A.z = cz + hx * 0.75; B.rx = B.x = cx + hz * 0.75; B.rz = B.z = cz - hx * 0.75; A.ox = A.oz = B.ox = B.oz = 0; A.y = K.heightAt(A.rx, A.rz) + 0.15; B.y = K.heightAt(B.rx, B.rz) + 0.15;
    Object.assign(A, set.a); Object.assign(B, set.b); A.socT = B.socT = 0; A.chat = B.chat = 0;
    for (let k = 0; k < K.crowd.active + 2; k++) K.socialStep(0.016);
    window.__A = A; window.__B = B;
    return { a: { chat: +A.chat.toFixed(1), clip: A.clip === K.crowd.J.clips.push ? 'push' : A.clip === K.crowd.J.clips.talk ? 'talk' : 'other' }, b: { chat: +B.chat.toFixed(1), clip: B.clip === K.crowd.J.clips.push ? 'push' : B.clip === K.crowd.J.clips.talk ? 'talk' : 'other' },
        watch: K.crowd.list.filter(W => W.on && W !== A && W !== B && W.chat > 0).length, social: Object.assign({}, K.crowd.social) }; }, set);
const g = await bring({ a: { nm: 4, soc: 0.9, aggr: 0.1, mood: 0.8 }, b: { nm: 8, soc: 0.9, aggr: 0.1, mood: 0.8 } });   // (4 + 8: they know each other)
await page.waitForTimeout(1200); await page.screenshot({ path: path.join(OUT, '01-friends-greet.png') });
check('friends greet and chat', g && g.a.chat > 0 && g.b.chat > 0 && g.a.clip === 'talk', JSON.stringify(g));
await page.waitForFunction(() => window.__A.chat <= 0, null, { polling: 300, timeout: 20000 }).catch(() => {});
const on = await page.evaluate(() => ({ walking: !window.__A.stand && window.__A.clip !== window.SK.crowd.J.clips.talk, rate: window.__A.rate }));
check('then on their way', on.walking && on.rate < 1.35, JSON.stringify(on));
let a = null; for (let k = 0; k < 6 && !(a && a.a.chat > 0); k++) a = await bring({ a: { nm: 1, soc: 0.2, aggr: 0.9, mood: 0.2 }, b: { nm: 2, soc: 0.2, aggr: 0.85, mood: 0.2 } });   // (an argument on one meeting in two)
await page.waitForTimeout(1200); await page.screenshot({ path: path.join(OUT, '02-argument.png') });
check('two hot heads argue', a && a.a.chat > 0 && [a.a.clip, a.b.clip].sort().join() === 'push,talk', JSON.stringify(a));
// an ordinary street, a minute and a half: friends walking together, some greetings, now and then an argument
await page.evaluate(() => { const K = window.SK; for (const P of K.crowd.list) if (P.on) P.socT = Math.random() * 10; K.crowd.social.greet = K.crowd.social.argue = 0;
    // (0.85.0) who really passes whom: in a quiet street hardly anybody does in a minute and a half, and then there is nothing to greet. Two walkers who know each other, sociable, side by side
    const M = window.__M = { met: 0, friends: 0 }, near = new Set(), ok = P => P.on && !P.stand && !P.seatArr && P.down <= 0 && P.fear <= 0 && P.free <= 0 && !P.agent;
    setInterval(() => { const L = K.crowd.list; for (let i = 0; i < K.crowd.active; i++) if (ok(L[i])) for (let j = i + 1; j < K.crowd.active; j++) { const P = L[i], Q = L[j], k = i + '/' + j; if (!ok(Q) || P.lead === Q || Q.lead === P) continue;
        const d = Math.hypot(P.rx - Q.rx, P.rz - Q.rz); if (d > 5) near.delete(k); else if (d < 1.9 && !near.has(k)) { near.add(k); M.met++; if ((P.nm * 7 + Q.nm * 7) % 4 === 0 && P.soc + Q.soc > 0.9) M.friends++; } } }, 150); });
let best = { together: 0, apart: -1 };
for (let k = 0; k < 9; k++) {                                         // (he walks on along the street: people come and go)
    await page.evaluate(() => { const K = window.SK, p = K.player; K.walkTo(p.x + Math.sin(p.h) * 25, p.z + Math.cos(p.h) * 25, p.h); });
    await page.waitForTimeout(10000);
    const f = await page.evaluate(() => { const F = window.SK.crowd.list.filter(P => P.on && P.lead && P.lead.on && P.chat <= 0); return { together: F.length, apart: F.length ? Math.max(...F.map(P => Math.hypot(P.rx - P.lead.rx, P.rz - P.lead.rz))) : -1 }; });
    if (f.together > best.together) best = f;
}
const st = await page.evaluate(() => Object.assign({}, window.SK.crowd.social, window.__M));
st.together = best.together; st.apart = Math.round(best.apart * 10) / 10;
await page.screenshot({ path: path.join(OUT, '03-street.png') });
check('a street: friends together, greetings', st.pairs > 0 && st.together > 0 && st.apart < 2 && (st.greet > 0 || st.friends < 2), JSON.stringify(st));
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
