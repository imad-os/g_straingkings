// 0.15.2 (owner: vice-crime jobs in the Ghost app): protection money from a club (paid; refused: the manager and his doorman
// fight, the manager beaten into paying), a deal in a club's VIP booth (the door arranged, in, the booth, out), photos of a man
// leaving a club with a woman (the phone's camera on him), a debt collected (hurt: he pays; killed: nothing). Pictures.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/vicejobs.mjs <out folder>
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
const G = (page) => page.evaluate(() => { const C = window.SK.gig.cur; return { cur: C ? C.O.kind + ':' + C.s : '', money: window.SK.game.money, msg: window.SK.jobs.msg }; });
const take = (page, kind) => page.evaluate((kind) => { const K = window.SK; K.gig.on.ghost = true; K.gig.offers.length = 0; const O = K.gigOffer('ghost', kind); if (!O) return null; const r = K.gigAccept(O, 0); return { r, pay: O.pay, from: O.from, ax: O.ax, az: O.az, mark: O.mark }; }, kind);
const { page, ctx } = await open('en-US', '&tod=2', true);
await page.evaluate(() => { const K = window.SK; K.age.v = 1; K.age.kid = false; K.setMature(true); K.applyAge(); K.setClock(23 * 60); K.world.noTraffic = true; K.game.money = 1000; K.gig.noTip = true; });
let out = {};
// 1 protection money, paid
let O = await take(page, 'protect');
await page.evaluate((O) => window.SK.walkTo(O.ax + 6, O.az + 6, 0), O); await settle(page);
await until(page, () => window.SK.gig.cur && window.SK.gig.cur.s === 1, 30000);
await page.evaluate(() => { window.SK.gig.cur.refuse = false; }); await page.waitForTimeout(1500); await shot(page, '01-manager');
let m0 = O.pay; await until(page, () => !window.SK.gig.cur, 60000);
let g = await G(page); out.paid = g.money - 1000;
check('protection: paid', !!O && out.paid === O.pay, JSON.stringify({ O, g }));
// 2 refused: he and his doorman fight; beaten, he pays
const before = (await G(page)).money;
O = await take(page, 'protect');
await page.evaluate((O) => window.SK.walkTo(O.ax + 6, O.az + 6, 0), O); await settle(page);
await until(page, () => window.SK.gig.cur && window.SK.gig.cur.s === 1, 30000);
await page.evaluate(() => { window.SK.gig.cur.refuse = true; });
const fight = await until(page, () => window.SK.gig.cur && window.SK.gig.cur.s === 2, 60000);
await page.waitForTimeout(1500); await shot(page, '02-refused');
await page.evaluate(() => { window.SK.player.hp = 9999; window.SK.gig.cur.A.P.hp = 40; });
await until(page, () => !window.SK.gig.cur, 20000);
g = await G(page);
check('protection: refused, beaten, paid', fight && g.money - before === O.pay, JSON.stringify({ fight, got: g.money - before, pay: O.pay }));
await page.evaluate(() => { const K = window.SK; K.setWanted(0); for (const A of K.agents.list) { A.on = false; A.P.on = false; } });
// 3 a VIP deal
const b3 = (await G(page)).money;
O = await take(page, 'vip');
await page.evaluate((O) => { const K = window.SK; K.walkTo(O.ax, O.az, 0); }, O); await settle(page);
await page.evaluate((O) => window.SK.enterPlace(O.from), O);
await until(page, () => window.SK.room.on && window.SK.gig.cur && window.SK.gig.cur.s === 1, 40000);
await page.evaluate(() => { const K = window.SK, c = K.club, p = K.player, x = 5.6, z = 13.5, wx = c.ox + c.ax * x + c.zx * z, wz = c.oz + c.az * x + c.zz * z; K.placePlayer(wx, wz, c.h - Math.PI / 2); p.y = c.oy; p.camYaw = p.h + 2.6; p.camInit = false; });
const deal = await until(page, () => window.SK.gig.cur && window.SK.gig.cur.s === 2, 30000);
await page.waitForTimeout(1500); await page.evaluate(() => window.SK.hold(true)); await page.waitForTimeout(1000); await shot(page, '03-vip-deal'); await page.evaluate(() => window.SK.hold(false));
await page.evaluate(() => window.SK.leaveClub());
await until(page, () => !window.SK.gig.cur, 30000);
g = await G(page);
check('a VIP deal', deal && g.money - b3 === O.pay, JSON.stringify({ deal, got: g.money - b3, pay: O.pay }));
// 4 the photos
const b4 = (await G(page)).money;
O = await take(page, 'photo');
await page.evaluate((O) => window.SK.walkTo(O.ax + O.anx * 14 || O.ax + 10, O.az + 10, 0), O); await settle(page);
await until(page, () => window.SK.gig.cur && window.SK.gig.cur.s === 1, 40000);
await page.waitForTimeout(2500);
await page.evaluate(() => { const K = window.SK, A = K.gig.cur.A, p = K.player; p.h = Math.atan2(A.x - p.x, A.z - p.z); p.camYaw = p.h; K.camOpen(); });
await page.waitForTimeout(1500);
await page.evaluate(() => { const K = window.SK, A = K.gig.cur && K.gig.cur.A, p = K.player; if (A) { p.h = Math.atan2(A.x - p.x, A.z - p.z); p.camYaw = p.h; } });
await page.waitForTimeout(800); await shot(page, '04-photo-viewfinder');
await page.evaluate(() => window.SK.camInput('confirm'));
const shotOk = await until(page, () => !window.SK.gig.cur, 15000);
await page.evaluate(() => window.SK.camClose(false));
g = await G(page);
check('photos of him', shotOk && g.money - b4 === O.pay, JSON.stringify({ shotOk, got: g.money - b4, pay: O.pay, mark: O.mark }));
// 5 a debt: hurt, he pays; killed, nothing
const b5 = (await G(page)).money;
O = await take(page, 'debt');
await page.evaluate((O) => window.SK.walkTo(O.ax + 5, O.az + 5, 0), O); await settle(page);
await until(page, () => window.SK.gig.cur && window.SK.gig.cur.A, 30000);
await page.evaluate(() => { window.SK.gig.cur.A.P.hp = 45; });
await until(page, () => !window.SK.gig.cur, 15000);
g = await G(page); const debt1 = g.money - b5;
O = await take(page, 'debt');
await page.evaluate((O) => window.SK.walkTo(O.ax + 5, O.az + 5, 0), O); await settle(page);
await until(page, () => window.SK.gig.cur && window.SK.gig.cur.A, 30000);
const b6 = (await G(page)).money;
await page.evaluate(() => { window.SK.gig.cur.A.P.hp = 0; });
await until(page, () => !window.SK.gig.cur, 15000);
g = await G(page);
check('a debt: hurt pays, dead does not', debt1 > 0 && g.money === b6, JSON.stringify({ debt1, dead: g.money - b6 }));
const ph2 = await page.evaluate(() => { const K = window.SK, T = K.TEXT.en; return ['protect', 'vip', 'photo', 'debt'].map(k => T.gg_kind[k]).join(' | '); });
check('the kinds named', !/undefined/.test(ph2), ph2);
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await ctx.close(); await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
