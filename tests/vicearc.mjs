// 0.15.3 (owner: missions around the night life; no sexual content): Nadia's arc against the ring. She writes by night once
// his name is known (18+); her thread offers the next job; 1 the lieutenant (outside a club: a photo of El Mahi with the phone's
// camera, his two men come), 2 the van (blocked by his car: stopped, the driver and his man dealt with, three women out, free),
// 3 the house in Bni Makada (six men, El Mahi with them). Pay, reputation, the save; Arabic. Pictures.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/vicearc.mjs <out folder>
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
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const errors = [];
async function open(locale, q, fake) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    if (fake) await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound${q || ''}`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}
const frames = (page, n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const press = async (page, i) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(150), frames(page, 3)]); await page.evaluate((i) => window.__press(i, false), i); await frames(page, 2); await page.waitForTimeout(150); };
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });

const settle = async (page) => { await page.waitForFunction(() => window.SK.LOAD.on, null, { polling: 200, timeout: 4000 }).catch(() => {}); await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {}); };
const until = (page, fn, ms) => page.waitForFunction(fn, null, { polling: 300, timeout: ms || 60000 }).then(() => true).catch(() => false);
const V = (page) => page.evaluate(() => { const v = window.SK.vc; return { met: v.met, done: v.done, cur: v.cur, s: v.s, money: window.SK.game.money, rep: window.SK.game.rep, last: (window.SK.wu.th.nadia || []).slice(-1).map(m => m.k)[0] || '' }; });
const killAll = (page) => page.evaluate(() => { for (const A of window.SK.vc.A) if (A && A.on && A.tag === 'vcMan') { A.P.hp = 0; A.on = false; A.P.on = false; } });
const { page, ctx } = await open('en-US', '&tod=2', true);
await page.evaluate(() => { const K = window.SK; K.age.v = 1; K.age.kid = false; K.setMature(true); K.applyAge(); K.setClock(22 * 60); K.world.noTraffic = true; K.game.money = 1000; K.game.rep = 500; K.rel.dangerT = 1e9; K.player.hp = 9999; });
const met = await until(page, () => window.SK.vc.met, 20000);
await page.evaluate(() => window.SK.openAppId('msg')); await page.waitForTimeout(600);
await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(800);
const th = await page.evaluate(() => ({ title: (document.querySelector('.ph-head b') || {}).textContent, rows: [...document.querySelectorAll('.ph-row .tx b')].map(e => e.textContent) }));
await shot(page, '01-nadia');
check('Nadia writes; her job offered', met && th.title === 'Nadia' && th.rows.some(r => /I’m in: The lieutenant/.test(r)), JSON.stringify(th).slice(0, 300));
// 1 the lieutenant
for (let i = 0; i < 8; i++) { const f = await page.evaluate(() => (document.querySelector('.ph-row.f .tx b') || {}).textContent || ''); if (/I’m in/.test(f)) break; await page.evaluate(() => window.SK.phoneInput('down')); }
await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(600);
let v = await V(page);
const S = await page.evaluate(() => { const K = window.SK, S = K.SHOPS.find(q => q.id === K.vc.club); return { x: S.px, z: S.pz, h: S.h }; });
await page.evaluate((S) => window.SK.walkTo(S.x + Math.sin(S.h + Math.PI) * 18, S.z + Math.cos(S.h + Math.PI) * 18, S.h), S); await settle(page);
const boss = await until(page, () => window.SK.vc.s === 1, 30000);
await page.evaluate(() => { const K = window.SK, B = K.vc.A[0], p = K.player; p.h = Math.atan2(B.x - p.x, B.z - p.z); p.camYaw = p.h; K.camOpen(); });
await page.waitForTimeout(1500); await page.evaluate(() => { const K = window.SK, B = K.vc.A[0], p = K.player; p.h = Math.atan2(B.x - p.x, B.z - p.z); p.camYaw = p.h; });
await page.waitForTimeout(800); await shot(page, '02-el-mahi');
await page.evaluate(() => window.SK.camInput('confirm'));
const seen = await until(page, () => window.SK.vc.s === 2, 15000);
await page.evaluate(() => window.SK.camClose(false)); await page.waitForTimeout(1500); await shot(page, '03-his-men');
await killAll(page);
await until(page, () => !window.SK.vc.cur, 15000);
v = await V(page);
check('1 the lieutenant: photo, his men', v.cur === 0 && boss && seen && v.done === 1 && v.money === 3000, JSON.stringify(v));
// 2 the van: blocked by his car
await page.evaluate(() => { const K = window.SK; K.setWanted(0); K.vc.day = -9; K.viceTake(); });
await until(page, () => window.SK.vc.s === 1 && window.SK.vc.N, 10000);
await page.evaluate(() => { const K = window.SK, N = K.vc.N, i = Math.min(N.n - 2, N.i + 3), x = N.R[i * 2], z = N.R[i * 2 + 1], h = Math.atan2(N.R[i * 2 + 2] - x, N.R[i * 2 + 3] - z); K.drv(x, z, h + Math.PI / 2, [0.2, 0.2, 0.2], true); });   // (his car across its way, a few streets ahead)
await settle(page);
const stopped = await until(page, () => window.SK.vc.s === 2, 60000);
await page.waitForTimeout(1500); await shot(page, '04-van-stopped');
await killAll(page);
const free = await until(page, () => window.SK.vc.s === 3, 15000);
await page.evaluate(() => { const K = window.SK; K.getOut(); }); await page.waitForTimeout(2500); await shot(page, '05-women-free');
await until(page, () => !window.SK.vc.cur, 20000);
v = await V(page);
check('2 the van: stopped, the women free', stopped && free && v.done === 2 && v.money === 6000, JSON.stringify(v));
// 3 the house
await page.evaluate(() => { const K = window.SK; K.setWanted(0); K.vc.day = -9; K.viceTake(); const r = K.roadAt(-645 + 30, 3282 + 30) || [-645 + 40, 3282 + 40]; K.walkTo(r[0], r[1], Math.atan2(-645 - r[0], 3282 - r[1])); });
await settle(page);
const guarded = await until(page, () => window.SK.vc.s === 1, 30000);
const n = await page.evaluate(() => window.SK.vc.A.filter(A => A && A.on).length);
await page.waitForTimeout(2000); await shot(page, '06-the-house');
await killAll(page);
await until(page, () => !window.SK.vc.cur, 15000);
v = await V(page);
check('3 the house: taken, the end', guarded && n === 6 && v.done === 3 && v.money === 12000 && v.last === 'vc_thanks3', JSON.stringify({ n, v }));
await page.evaluate(() => window.SK.saveGame());
const sv = await page.evaluate(() => MyPC.load('auto', null).vc);
check('in the save', sv && sv.d === 3, JSON.stringify(sv));
await ctx.close();
{
    const { page, ctx } = await open('ar', '&tod=2', true);
    await page.evaluate(() => { const K = window.SK; K.age.v = 1; K.age.kid = false; K.setMature(true); K.setClock(22 * 60); K.game.rep = 500; });
    await until(page, () => window.SK.vc.met, 20000);
    await page.evaluate(() => window.SK.openAppId('msg')); await page.waitForTimeout(600);
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(800);
    const t2 = await page.evaluate(() => ({ title: (document.querySelector('.ph-head b') || {}).textContent, rows: [...document.querySelectorAll('.ph-row .tx b')].map(e => e.textContent) }));
    check('arabic', t2.title === 'نادية' && t2.rows.some(r => /أنا معك/.test(r)), JSON.stringify(t2).slice(0, 200));
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
