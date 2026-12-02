// 0.16.0 (owner 2026-12-02: "she helps on missions like a partner, attacks gangsters too, not overpowered, just like other NPCs,
// and she has her own mind to decide whether to come by the relationship level"): asked in her thread she says no for her
// reasons (trust, a night shift), yes when she wants to; she comes by taxi (the GPS), stays at his side, takes on gang members
// (her shots hurt them, the police never), rides in his car's passenger seat and gets out with him, pulls out when hurt (then
// refuses for two days), goes home when sent. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/partner.mjs <out folder>
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/romance.mjs <out folder>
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
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }
const errors = [];
async function open(locale, q) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound${q || ''}`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 });
const until = (page, fn, ms) => page.waitForFunction(fn, null, { polling: 300, timeout: ms || 60000 }).then(() => true).catch(() => false);
const last = (page) => page.evaluate(() => (window.SK.wu.th.salma || []).slice(-1).map(m => m.k)[0] || '');
const PT = (page) => page.evaluate(() => { const K = window.SK, P = K.rel.pt, A = P && P.A; return { st: P ? P.st : '', A: !!(A && A.on), d: A && A.on ? Math.round(Math.hypot(A.x - K.player.x, A.z - K.player.z) * 10) / 10 : -1, ally: K.agents.ally === A && !!A, tgt: !!(A && A.tgt), pax: !!(K.gig.pax && K.gig.pax.pt) }; });
const ask = async (page, set) => { await page.evaluate((set) => { const K = window.SK, r = K.rel; Object.assign(r, set); r.pt = null; K.askPartner(); }, set); await until(page, () => !window.SK.rel.pt || window.SK.rel.pt.st !== 'ask', 30000); return last(page); };
const { page, ctx } = await open('en-US');
await page.evaluate(() => { const K = window.SK, r = K.rel; r.met = true; r.dangerT = 1e9; r.nextMsg = 1e9; K.setClock(15 * 60); K.world.noTraffic = true; K.player.hp = 9999; K.game.money = 1000; });
// 1 her own mind
let a = await ask(page, { stage: 2, love: 32, trust: 18, day: 3, hurtDay: -9 });
check('low trust: she says no', a === 'rl_pt_trust' && !(await page.evaluate(() => window.SK.rel.pt)), a);
await page.evaluate(() => window.SK.setClock(22 * 60));
a = await ask(page, { stage: 3, love: 90, trust: 90, day: 4, hurtDay: -9 });
check('a night shift: no', a === 'rl_pt_shift', a);
await page.evaluate(() => window.SK.setClock(15 * 60));
a = await ask(page, { stage: 3, love: 90, trust: 85, day: 6, hurtDay: -9 });
check('she wants to: yes', a === 'rl_pt_yes', a);
// 2 she comes by taxi: the GPS to her, then at his side
const came = await until(page, () => window.SK.rel.pt && window.SK.rel.pt.A && window.SK.rel.pt.A.on, 30000);
let p = await PT(page);
await page.waitForTimeout(1500); await shot(page, '01-she-arrives');
const obj = await page.evaluate(() => window.SK.mission ? window.SK.mission.obj : document.querySelector('.ply-obj') ? document.querySelector('.ply-obj').textContent : '');
check('she comes (the GPS to her)', came && p.st === 'coming' && p.d > 15, JSON.stringify(p) + ' ' + obj);
await page.evaluate(() => { const K = window.SK, A = K.rel.pt.A; K.walkTo(A.x + 2, A.z + 2, 0); });
await until(page, () => window.SK.rel.pt && window.SK.rel.pt.st === 'with', 20000);
await page.evaluate(() => { const K = window.SK; K.walkTo(K.player.x + Math.sin(K.player.h) * 14, K.player.z + Math.cos(K.player.h) * 14, K.player.h); });
await page.waitForTimeout(7000);
p = await PT(page);
await shot(page, '02-at-his-side');
check('with him, at his side', p.st === 'with' && p.ally && p.d < 5, JSON.stringify(p));
// 3 a fight: three gang members, she takes them on (her shots hurt them)
const hp0 = await page.evaluate(() => { const K = window.SK, h = K.player.h, L = []; for (let k = 0; k < 3; k++) { const x = K.player.x + Math.sin(h) * 16 + (k - 1) * 2.5, z = K.player.z + Math.cos(h) * 16; const A = K.spawnAgent(1, 2, x, z, h + Math.PI); if (A) { A.tag = 'test'; A.P.hp = 85; L.push(A); } } window.__foes = L; return L.map(A => A.P.hp); });
await page.evaluate(() => { for (const A of window.__foes) window.SK.setHostile(A, true); });
const aimed = await until(page, () => { const A = window.SK.rel.pt && window.SK.rel.pt.A; return A && A.tgt && A.act === 2; }, 20000);
await page.evaluate(() => window.SK.hold && window.SK.hold(true)); await page.waitForTimeout(900); await shot(page, '03-she-fights'); await page.evaluate(() => window.SK.hold && window.SK.hold(false));
await page.waitForTimeout(20000);
const hp1 = await page.evaluate(() => window.__foes.map(A => Math.round(A.P.hp)));
check('a fight: she aims and hits them', aimed && hp1.some((h, i) => h < hp0[i]), 'before ' + hp0.join('/') + ' after ' + hp1.join('/'));
const cop = await page.evaluate(() => { const K = window.SK, A = K.rel.pt && K.rel.pt.A; if (!A) return 'none'; for (const F of window.__foes) { F.P.hp = 0; F.on = false; } const C = K.spawnAgent(0, 2, K.player.x + 8, K.player.z, 0); K.setHostile(C, true); C.tag = 'test'; A.tgtT = 0; return new Promise(r => setTimeout(() => { const t = A.tgt; K.freeAgent ? K.freeAgent(C) : (C.on = false); r(t === C ? 'police' : 'not police'); }, 1500)); });
check('never at the police', cop === 'not police', cop);
// 4 his car: she takes the passenger seat, gets out with him
await page.evaluate(() => { const K = window.SK; K.drv(K.player.x, K.player.z, K.player.h); });
await until(page, () => window.SK.gig.pax && window.SK.gig.pax.pt, 15000);
p = await PT(page); await page.waitForTimeout(1200); await shot(page, '04-in-his-car');
check('in his car: the passenger seat', p.pax && !p.A, JSON.stringify(p));
await page.evaluate(() => window.SK.getOut()); await until(page, () => { const P = window.SK.rel.pt; return window.SK.player.on && P && P.A && P.A.on; }, 15000);
p = await PT(page);
check('out with him', p.A && !p.pax && p.d < 4, JSON.stringify(p));
// 5 hurt: she pulls out (not killed), then no for two days
await page.evaluate(() => { const A = window.SK.rel.pt.A; A.P.hp = 40; });
await until(page, () => !window.SK.rel.pt, 5000);
a = await last(page);
const hurtDay = await page.evaluate(() => window.SK.rel.hurtDay === window.SK.rel.day);
await page.waitForTimeout(800); await shot(page, '05-hurt');
check('hurt: she pulls out', a === 'rl_pt_out' && hurtDay, a);
a = await ask(page, { stage: 3, love: 90, trust: 85 });
check('hurt yesterday: no', a === 'rl_pt_hurt', a);
// 6 sent home: a good evening
a = await ask(page, { stage: 3, love: 80, trust: 85, hurtDay: -9 });
await until(page, () => window.SK.rel.pt && window.SK.rel.pt.A && window.SK.rel.pt.A.on, 20000);
await page.evaluate(() => { const K = window.SK, A = K.rel.pt.A; K.walkTo(A.x + 2, A.z + 2, 0); });
await until(page, () => window.SK.rel.pt && window.SK.rel.pt.st === 'with', 20000);
const love0 = await page.evaluate(() => window.SK.rel.love);
await page.evaluate(() => { window.SK.openAppId('msg'); }); await page.waitForTimeout(500);
await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(700);
const rows = await page.evaluate(() => [...document.querySelectorAll('.ph-row .tx b')].map(e => e.textContent));
await shot(page, '06-thread');
await page.evaluate(() => window.SK.openPhone(false));
await page.evaluate(() => window.SK.sendHome()); await page.waitForTimeout(600);
a = await last(page); const love1 = await page.evaluate(() => window.SK.rel.love);
check('her thread: send her home', rows.includes('Send her home') && a === 'rl_pt_byeR' && love1 > love0, rows.join(' | ') + ' · ' + a);
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
