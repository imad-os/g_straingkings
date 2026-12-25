// 0.22.0: she walks in from out of sight, never leaves unless sent home / arrested / killed, stays near him. 0.16.0 (owner 2026-12-02: "she helps on missions like a partner, attacks gangsters too, not overpowered, just like other NPCs,
// and she has her own mind to decide whether to come by the relationship level"): asked in her thread she says no for her
// reasons (trust, a night shift), yes when she wants to; she comes by taxi , takes on gang members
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
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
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
// 2 (0.22.0) she comes on foot, from out of sight
await page.evaluate(() => { window.__born = null; const K = window.SK; let had = false; const f = () => { const P = K.rel.pt, A = P && P.A; if (A && A.on && !had) { had = true; window.__born = { seen: K.salmaSeen(A.x, A.z), d: Math.round(Math.hypot(A.x - K.player.x, A.z - K.player.z)) }; } if (!had) requestAnimationFrame(f); }; f(); });
const came = await until(page, () => window.__born, 40000);
const born = await page.evaluate(() => window.__born);
check('she appears out of sight', came && !born.seen && born.d > 18, JSON.stringify(born));
const walked = await until(page, () => window.SK.rel.pt && window.SK.rel.pt.st === 'with', 90000);
let p = await PT(page); await page.waitForTimeout(800); await shot(page, '01-she-arrives');
check('she walks up to him', walked && p.d < 7, JSON.stringify(p) + ' said ' + (await page.evaluate(() => window.SK.salmaSaid.join(','))));
await page.evaluate(() => { const K = window.SK; K.walkTo(K.player.x + Math.sin(K.player.h) * 4, K.player.z + Math.cos(K.player.h) * 4, K.player.h); });
await page.waitForTimeout(6000); p = await PT(page); await shot(page, '02-at-his-side');
check('with him, at his side', p.st === 'with' && p.ally && p.d < 6, JSON.stringify(p));
// 3 she never leaves on her own: a long day, 4 stars, a bad wound
await page.evaluate(() => { const K = window.SK; K.rel.pt.age = 5000; K.heatNow.level = 4; K.rel.pt.A.P.hp = 30; });
await page.waitForTimeout(6000); p = await PT(page);
await page.evaluate(() => { window.SK.heatNow.level = 0; window.SK.resetPolice && window.SK.resetPolice(); if (window.SK.rel.pt && window.SK.rel.pt.A) window.SK.rel.pt.A.P.hp = 160; });
check('long day, 4 stars, hurt: she stays', p.st === 'with', JSON.stringify(p));
// 4 an enemy running away: she does not follow him far
await page.evaluate(() => { const K = window.SK, h = K.player.h; K.clearAgents && 0; const A = K.spawnAgent(1, 0, K.player.x + Math.sin(h) * 4, K.player.z + Math.cos(h) * 4, h); A.tag = 'test'; A.P.hp = 5000; K.setHostile(A, true); window.__run = A; window.__far = 0; let n = 0; const f = () => { const q = window.__run, P = K.rel.pt, S = P && P.A; if (!q) return; if (++n % 2 === 0) { q.x += Math.sin(h) * 0.35; q.z += Math.cos(h) * 0.35; q.P.x = q.P.rx = q.x; q.P.z = q.P.rz = q.z; } if (S && S.on) window.__far = Math.max(window.__far, Math.hypot(S.x - K.player.x, S.z - K.player.z)); requestAnimationFrame(f); }; f(); });
await page.waitForTimeout(12000);
const chase = await page.evaluate(() => { const K = window.SK, q = window.__run; window.__run = null; const r = { her: Math.round(window.__far * 10) / 10, him: Math.round(Math.hypot(q.x - K.player.x, q.z - K.player.z)) }; q.on = false; q.P.on = false; q.tag = ''; return r; });
p = await PT(page); await shot(page, '03-runner');
check('a runner: she stays by him', chase.him > 40 && chase.her < 15 && p.d < 12, JSON.stringify(chase) + ' ' + JSON.stringify(p));
// 5 his car: she takes the passenger seat, gets out with him
await page.evaluate(() => { const K = window.SK; K.drv(K.player.x, K.player.z, K.player.h); });
await until(page, () => window.SK.gig.pax && window.SK.gig.pax.pt, 25000);
p = await PT(page); await page.waitForTimeout(1200); await shot(page, '04-in-his-car');
check('in his car: the passenger seat', p.pax && !p.A, JSON.stringify(p));
await page.evaluate(() => window.SK.getOut()); await until(page, () => { const P = window.SK.rel.pt; return window.SK.player.on && P && P.A && P.A.on; }, 15000);
p = await PT(page);
check('out with him, by her door', p.A && !p.pax && p.d < 5, JSON.stringify(p));
// 6 left far behind: still with him, she comes up again on foot
await page.waitForTimeout(2000);
await page.evaluate(() => { const K = window.SK; K.walkTo(K.player.x + 320, K.player.z + 40, K.player.h); window.__born = null; const old = K.rel.pt.A; const f = () => { const P = K.rel.pt, A = P && P.A; if (A && A.on && Math.hypot(A.x - K.player.x, A.z - K.player.z) < 100) { window.__born = { seen: K.salmaSeen(A.x, A.z), d: Math.round(Math.hypot(A.x - K.player.x, A.z - K.player.z)) }; return; } requestAnimationFrame(f); }; f(); });
const again = await until(page, () => window.__born, 120000);
const b2 = await page.evaluate(() => window.__born);
const back = await until(page, () => { const P = window.SK.rel.pt, A = P && P.A; return A && A.on && Math.hypot(A.x - window.SK.player.x, A.z - window.SK.player.z) < 8; }, 120000);
p = await PT(page); await shot(page, '05-caught-up');
check('left far behind: she catches up', again && back && p.st === 'with' && !b2.seen, JSON.stringify(b2) + ' ' + JSON.stringify(p));
// 7 a mission: she says what to do, the arrival, the end
await page.evaluate(() => { const K = window.SK; K.salmaSaid.length = 0; K.beginStory(1); });
await page.waitForTimeout(9000); await shot(page, '06-mission');
await until(page, () => window.SK.mis.target && !window.SK.mis.cine, 60000);
await page.evaluate(() => { const K = window.SK, m = K.mis; K.walkTo(m.tx + 4, m.tz + 4, K.player.h); });
await page.waitForTimeout(30000); await shot(page, '06b-at-the-mark');
const sm = await page.evaluate(() => ({ said: window.SK.salmaSaid.slice(), obj: window.SK.mis.obj }));
check('a mission: she reminds him', sm.said.some(k => k.startsWith('m_go')) && sm.said.some(k => k.startsWith('obj_') || k.startsWith('rem')), JSON.stringify(sm));
const am = await page.evaluate(() => { const K = window.SK, m = K.mis; return { t: m.target, d: Math.round(Math.hypot(K.player.x - m.tx, K.player.z - m.tz)), on: K.player.on, cine: m.cine }; });
check('at the mark: she says so', sm.said.some(k => k.startsWith('arrive')), sm.said.join(',') + ' ' + JSON.stringify(am) + ' ' + JSON.stringify(await PT(page)));
await page.evaluate(() => { window.SK.salmaSaid.length = 0; window.SK.missionFail('time'); });
await page.waitForTimeout(6000);
const sf = await page.evaluate(() => window.SK.salmaSaid.slice());
check('failed: she reacts, and stays unless long out', sf.some(k => k.startsWith('m_fail')), sf.join(','));
// 8 sent home: she walks away, gone only out of sight
await page.evaluate(() => { const K = window.SK; K.walkTo(-0 + K.player.x, K.player.z, K.player.h); });
if (!(await page.evaluate(() => !!window.SK.rel.pt))) { a = await ask(page, { stage: 3, love: 90, trust: 90, hurtDay: -9 }); await until(page, () => window.SK.rel.pt && window.SK.rel.pt.st === 'with', 90000); }
await until(page, () => { const A = window.SK.rel.pt && window.SK.rel.pt.A; return A && A.on; }, 60000);
console.log('     before sending home', JSON.stringify(await PT(page)));
const love0 = await page.evaluate(() => window.SK.rel.love);
await page.evaluate(() => { const K = window.SK; window.__w = K.rel.pt.A; K.sendHome(); });
await page.waitForTimeout(1500);
const w = await page.evaluate(() => ({ on: window.__w.on, tag: window.__w.tag }));
await shot(page, '07-walking-home');
a = await last(page); const love1 = await page.evaluate(() => window.SK.rel.love);
check('sent home: she walks off', w.on && w.tag === 'gfGo' && a === 'rl_pt_byeR' && love1 >= love0, JSON.stringify(w) + ' ' + a);
// 9 arrested with him / killed: then she is gone
await page.evaluate(() => { const K = window.SK, r = K.rel; Object.assign(r, { stage: 3, love: 90, trust: 90, hurtDay: -9, day: 6 }); K.askPartner(); });
await until(page, () => window.SK.rel.pt && window.SK.rel.pt.st === 'with', 120000);
await page.evaluate(() => { const A = window.SK.rel.pt.A; A.P.hp = 0; A.P.down = 4; });
await until(page, () => !window.SK.rel.pt, 8000);
check('killed: she leaves him', await page.evaluate(() => !window.SK.rel.pt && window.SK.rel.hurtDay > window.SK.rel.day), 'hurtDay set');
await page.evaluate(() => { const K = window.SK, r = K.rel; Object.assign(r, { stage: 3, love: 90, trust: 90, hurtDay: -9, day: 6 }); K.askPartner(); });
await until(page, () => window.SK.rel.pt && window.SK.rel.pt.st === 'with', 120000);
await page.evaluate(() => { window.SK.game.arrests++; });
await until(page, () => !window.SK.rel.pt, 8000);
check('arrested: she is taken', await page.evaluate(() => !window.SK.rel.pt), 'ok');
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
