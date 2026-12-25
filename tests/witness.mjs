// (0.16.12, todo item 6: "witnesses for the police"): a crime seen by a passer-by: they stop, turn away and call (a red ring on
// the minimap); the call gets through (stars, where they saw him, on foot / his car); a witness paid in a talk, or one scared off by
// a gun pointed at them, does not call; the witness's description of his car is wrong once he is out of it: the search runs out sooner.
//   SDK=/path/to/mypc-sdk.js node tests/witness.mjs <out folder>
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
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=3&tod=0&weather=clear&nosound&opt=people:4`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK; K.talk.first = 1e9; K.resetPolice(); K.game.money = 2000; });
// (game time: the cloud's frames are slow; waits are on K.world.time)
const until = (fn, s) => page.evaluate(async ([f, s]) => { const K = window.SK, t0 = K.world.time, F = eval(f); while (K.world.time - t0 < s) { if (F(K)) return true; await new Promise(r => setTimeout(r, 100)); } return !!F(K); }, [String(fn), s]);
const gameWait = (s) => until(() => false, s);
await gameWait(6);
// a crime where people are: a witness, on the phone (the nearest one who saw)
async function crimeHere(type) {
    for (let k = 0; k < 6; k++) {
        const ok = await page.evaluate((type) => { const K = window.SK, p = K.player; K.crime(p.x, p.z, type); return true; }, type);
        if (await until((K) => K.WIT.some(S => S.P), 3)) return true;
        await page.evaluate(() => { const K = window.SK, p = K.player; K.walkTo(p.x + Math.sin(p.h) * 40, p.z + Math.cos(p.h) * 40, p.h); });
        await gameWait(4);
    }
    return false;
}
// 1. the call gets through
let got = await crimeHere(1);
const A = await page.evaluate(async () => { const K = window.SK, S = K.WIT.find(S => S.P), P = S.P, x0 = P.rx, z0 = P.rz, t0 = K.world.time;
    while (K.world.time - t0 < 2) await new Promise(r => setTimeout(r, 100));
    return { wit: P.wit, moved: +Math.hypot(P.rx - x0, P.rz - z0).toFixed(2), talk: P.clip === K.crowd.J.clips.talk || !!P.seatArr, d: +Math.hypot(P.rx - K.player.x, P.rz - K.player.z).toFixed(1), level: K.heat.level }; });
await page.screenshot({ path: path.join(OUT, '01-witness.png') });
check('a witness calls', got && A.wit === 1 && A.moved < 0.6 && A.talk && A.level === 0, JSON.stringify(A));
const thru = await until((K) => K.heat.level >= 1, 12);
const B = await page.evaluate(() => { const K = window.SK; return { level: K.heat.level, calls: K.heat.calls, dsc: K.heat.dsc, d: +Math.hypot(K.heat.cx - K.player.x, K.heat.cz - K.player.z).toFixed(1), left: K.WIT.filter(S => S.P).length }; });
check('the call gets through', thru && B.calls >= 1 && B.dsc === 1 && B.left === 0, JSON.stringify(B));
// 2. a witness paid in a talk does not call
await page.evaluate(() => { const K = window.SK; K.resetPolice(); const p = K.player; K.walkTo(p.x + Math.sin(p.h) * 60, p.z + Math.cos(p.h) * 60, p.h); });
await gameWait(5);
got = await crimeHere(1);
const C = await page.evaluate(async () => { const K = window.SK, P = K.WIT.find(S => S.P).P; P.brave = 0.1; P.warm = 0.2; P.memV = 0.3; const m0 = K.game.money, a = Math.atan2(P.rx - K.player.x, P.rz - K.player.z);
    K.walkTo(P.rx - Math.sin(a) * 1.4, P.rz - Math.cos(a) * 1.4, a); const t0 = K.world.time; while (K.world.time - t0 < 0.5) await new Promise(r => setTimeout(r, 50));
    K.talkOpen(P); const opts = K.talk.opts.slice(); window.__W = P; window.__m0 = m0;
    return { opts, wit: P.wit }; });
await page.waitForTimeout(800); await page.screenshot({ path: path.join(OUT, '02-bribe.png') });
const top = await page.evaluate(() => { const pn = document.querySelector('.talkp'); pn.style.pointerEvents = 'auto'; const r = document.querySelector('.talkp .tk-o'), b = r.getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); pn.style.pointerEvents = '';   // (the panel takes no pointer: for this look only)
    return { onTop: !!e && r.contains(e), over: e ? (e.tagName + '.' + e.className + '#' + e.id + ' < ' + (e.parentElement ? e.parentElement.tagName + '.' + e.parentElement.className + '#' + e.parentElement.id : '')) : null, text: r.textContent, sel: r.classList.contains('f'), y: Math.round(b.top), panelTop: Math.round(document.querySelector('.talkp').getBoundingClientRect().top) }; });
check('the first answer shown, selected', top.onTop && top.sel && top.y >= top.panelTop, JSON.stringify(top));
const C2 = await page.evaluate(() => { const K = window.SK; K.talk.sel = K.talk.opts.indexOf('bribe'); K.talkInput('confirm'); return { line: K.talk.line, paid: window.__m0 - K.game.money, wit: window.__W.wit }; });
await page.waitForTimeout(600); await page.screenshot({ path: path.join(OUT, '03-bribed.png') });
await until((K) => !K.talk.on, 6);
const quiet = !(await until((K) => K.heat.level > 0, 12));
const C3 = await page.evaluate(() => ({ level: window.SK.heat.level, silenced: window.SK.heat.silenced, wit: window.__W.wit }));
check('the options: hush, bribe', got && C.opts[0] === 'hush' && C.opts.includes('bribe'), JSON.stringify(C.opts));
check('paid, the witness does not call', C2.paid === 200 && quiet && C3.silenced >= 1 && C3.wit === -1, JSON.stringify({ ...C2, ...C3 }));
// 3. a gun pointed at a witness: they run, no call
await page.evaluate(() => { const K = window.SK; K.resetPolice(); if (K.talk.on) K.talkClose(); const p = K.player; K.walkTo(p.x + Math.sin(p.h) * 60, p.z + Math.cos(p.h) * 60, p.h); K.arms.have[2] = true; K.arms.ammo[2] = 60; K.arms.mag[2] = 12; K.arms.cur = 2; });
await gameWait(5);
got = await crimeHere(1);
const D = await page.evaluate(async () => { const K = window.SK, P = K.WIT.find(S => S.P).P; P.brave = 0.3; const a = Math.atan2(P.rx - K.player.x, P.rz - K.player.z);
    if (Math.hypot(P.rx - K.player.x, P.rz - K.player.z) > 30) K.walkTo(P.rx - Math.sin(a) * 12, P.rz - Math.cos(a) * 12, a); else K.player.h = a;
    K.aimHold(true); const t0 = K.world.time; while (K.world.time - t0 < 3 && P.free <= 0) { K.arms.target = P; await new Promise(r => setTimeout(r, 50)); }
    window.__W = P; return { free: +P.free.toFixed(1), wit: P.wit, aim: K.arms.aim }; });
await page.screenshot({ path: path.join(OUT, '04-scared.png') });
await page.evaluate(() => window.SK.aimHold(false));
const quiet2 = !(await until((K) => K.heat.level > 0, 12));
check('a gun pointed: they run, no call', got && D.free > 0 && quiet2, JSON.stringify(D) + ' wanted after: ' + !quiet2);
// 4. the description: seen in a car, out of it, the search runs out sooner
await page.evaluate(() => { const K = window.SK; K.resetPolice(); K.arms.cur = 0; const p = K.player; K.walkTo(p.x + Math.sin(p.h) * 60, p.z + Math.cos(p.h) * 60, p.h); });
await gameWait(4);
for (let k = 0; k < 8; k++) {                                     // (somewhere with people about)
    const n = await page.evaluate(() => { const K = window.SK, p = K.player; let n = 0; for (const P of K.crowd.list) if (P.on && !P.wit && Math.hypot(P.rx - p.x, P.rz - p.z) < 18) n++; return n; });
    if (n >= 2) break;
    await page.evaluate(() => { const K = window.SK, p = K.player; K.walkTo(p.x + Math.sin(p.h) * 30, p.z + Math.cos(p.h) * 30, p.h); }); await gameWait(3);
}
const E = await page.evaluate(async () => { const K = window.SK, p = K.player, x = p.x, z = p.z, h = p.h; K.drv(x, z, h);
    let t0 = K.world.time; while (K.world.time - t0 < 2) await new Promise(r => setTimeout(r, 100));
    let ok = false;
    for (let k = 0; k < 5 && !ok; k++) { const v = K.drive.veh; K.crime(v.px, v.pz, 1); t0 = K.world.time; while (K.world.time - t0 < 2.5 && !K.WIT.some(S => S.P)) await new Promise(r => setTimeout(r, 100)); ok = K.WIT.some(S => S.P); }
    if (!ok) { const v = K.drive.veh; let n = 0, w = 0, hurt = 0, free = 0; for (const P of K.crowd.list) { if (!P.on) continue; const d = Math.hypot(P.rx - v.px, P.rz - v.pz); if (d < 30) { n++; if (P.wit) w++; if (P.hurtT > 0) hurt++; if (P.free > 0) free++; } } return { none: true, n, w, hurt, free, drive: K.drive.on, cn: K.arms.cn, grace: K.heat.grace }; }
    t0 = K.world.time; while (K.world.time - t0 < 12 && K.heat.level < 1) await new Promise(r => setTimeout(r, 100));
    const dsc = K.heat.dsc, dSi = K.heat.dSi === K.drive.si;
    const v = K.drive.veh; K.walkTo(v.px + 3, v.pz + 3, h);                       // (out of the car he was described in)
    const u0 = K.heat.unseen; t0 = K.world.time; while (K.world.time - t0 < 3) await new Promise(r => setTimeout(r, 100));
    return { dsc, dSi, level: K.heat.level, rate: +((K.heat.unseen - u0) / (K.world.time - t0)).toFixed(2), still: K.heat.dsc, seen: K.heat.seen }; });
check('described: his car; out of it, sooner lost', E.dsc === 2 && E.dSi && (E.still === 0 || E.rate > 1.5), JSON.stringify(E));
await page.screenshot({ path: path.join(OUT, '05-described.png') });
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
