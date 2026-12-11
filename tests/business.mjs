// Businesses (0.7.2, src/sim/shops.js BIZ): the club Le Phare on the Corniche (for sale after Act 1) and two cafés. Each: its
// front and sign on the building, the prompt at its door, the screen (buy, take the takings, two improvements), the safe filling
// with play time (three days at most), the money it pays, the improvements adding to it, the save keeping it all; the club
// locked before Act 1 is done. Screenshots of each front (by night: the signs lit), the screens, the minimap's marks.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/business.mjs <out folder>   (LANG=ar: in Arabic)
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });   // (0.48.0: the PC's graphics chip by default)
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(16) + ' ' + (info || '')); if (!ok) fails++; }
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1, locale: process.env.LANG_UI || 'en-GB' });
const page = await ctx.newPage();
await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&story=1&gfx=2&res=5&tod=${process.env.TOD || 2}&weather=clear&nosound`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(480, 270).catch(() => {});
await page.waitForTimeout(2000);
const shot = (n) => page.screenshot({ path: path.join(OUT, 'biz-' + n + '.png'), timeout: 120000 });
const rows = () => page.evaluate(() => [...document.querySelectorAll('.gm-list .gm-item')].map(e => e.textContent.replace(/\s+/g, ' ').trim()));
const prompt = () => page.evaluate(() => { const e = document.querySelector('#hud .prompt'); return e && e.style.display !== 'none' ? e.textContent : ''; });
// stand at a business's door, facing it, until its front is built
async function goTo(id) {
    await page.evaluate((id) => { const K = window.SK, S = K.SHOPS.find(s => s.id === id); K.resetPolice(); K.walkTo(S.px - Math.cos(S.h) * 0.2, S.pz + Math.sin(S.h) * 0.2, S.h + Math.PI / 2); }, id);
    await page.waitForFunction((id) => { const S = window.SK.SHOPS.find(s => s.id === id); return !!S.front; }, id, { polling: 1000, timeout: 240000 }).catch(() => {});
    await page.waitForTimeout(2500);
}
// 1. the club before Act 1 is done: locked
await goTo('phare');
let p = await prompt();
await page.evaluate(() => window.SK.shopScreen()); await page.waitForTimeout(800);
let r = await rows();
check('club locked', /Phare/.test(p) && r.length === 1 && /Act 1/.test(r[0]), 'prompt "' + p + '", rows ' + r.join(' | '));
await shot('1-club-locked');
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
// 2. after Act 1: bought, the safe fills, the takings taken, an improvement, the front at night
await page.evaluate(() => { const K = window.SK; K.story.idx = 16; K.game.money = 30000; });
await page.evaluate(() => window.SK.shopScreen()); await page.waitForTimeout(800);
await page.keyboard.press('Enter'); await page.waitForTimeout(800);
r = await rows();
const own = await page.evaluate(() => !!window.SK.shops.owned.phare);
check('club bought', own && r.length === 3, 'rows ' + r.join(' | ') + ', money ' + await page.evaluate(() => window.SK.game.money));
await shot('2-club-screen');
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
const fill = await page.evaluate(() => { const K = window.SK, S = K.SHOPS.find(s => s.id === 'phare'); K.bizStep(0, 5); return Math.round(S.cash); });
check('safe 3 days', fill === 2700, 'after 5 days: ' + fill + ' DH (3 x 900)');
await page.evaluate(() => window.SK.shopScreen()); await page.waitForTimeout(800);   // (0.8.1: A at an owned club's door goes in; its screen is at the safe inside)
const m0 = await page.evaluate(() => window.SK.game.money);
await page.keyboard.press('Enter'); await page.waitForTimeout(800);
const m1 = await page.evaluate(() => window.SK.game.money);
check('takings', m1 - m0 === 2700, m0 + ' -> ' + m1 + ' DH');
await page.keyboard.press('ArrowDown'); await page.waitForTimeout(200); await page.keyboard.press('Enter'); await page.waitForTimeout(800);
const inc = await page.evaluate(() => { const K = window.SK, S = K.SHOPS.find(s => s.id === 'phare'); return [S.up, K.game.money]; });
r = await rows();
check('improvement', inc[0] === 1 && inc[1] === m1 - 3000, 'bits ' + inc[0] + ', money ' + inc[1] + ', rows ' + r.join(' | '));
await shot('3-club-upgrade');
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
await page.evaluate(() => { const K = window.SK, S = K.SHOPS.find(s => s.id === 'phare'); K.walkTo(S.px - Math.cos(S.h) * 9, S.pz + Math.sin(S.h) * 9, S.h - Math.PI / 2); });
await page.waitForTimeout(3500);
await shot('4-club-front');
// 3. the two cafés: fronts, prompts, bought
for (const id of ['zarqa', 'nejma']) {
    await goTo(id);
    p = await prompt();
    await page.evaluate(() => window.SK.shopScreen()); await page.waitForTimeout(800);
    await page.keyboard.press('Enter'); await page.waitForTimeout(800);
    const o = await page.evaluate((id) => !!window.SK.shops.owned[id], id);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    await page.evaluate((id) => { const K = window.SK, S = K.SHOPS.find(s => s.id === id); K.walkTo(S.px - Math.cos(S.h) * 8, S.pz + Math.sin(S.h) * 8, S.h - Math.PI / 2); }, id);
    await page.waitForTimeout(3500);
    await shot('5-' + id);
    const fr = await page.evaluate((id) => !!window.SK.SHOPS.find(s => s.id === id).front, id);
    check(id, o && fr && p.length > 3, 'prompt "' + p + '", front ' + fr + ', owned ' + o);
}
// 4. the save keeps the businesses
const sv = await page.evaluate(() => { const K = window.SK; K.bizStep(0, 1); K.saveGame(); const s = MyPC.load('auto', null);
    for (const S of K.SHOPS) if (S.kind === 'biz') { S.cash = 0; S.up = 0; delete K.shops.owned[S.id]; }
    K.loadGame(); return { bz: s.bz, own: ['phare', 'zarqa', 'nejma'].filter(id => K.shops.owned[id]).length, up: K.SHOPS.find(s => s.id === 'phare').up, cash: Math.round(K.SHOPS.find(s => s.id === 'zarqa').cash) }; });
check('save', sv.own === 3 && sv.up === 1 && sv.cash >= 220 && sv.cash < 260, JSON.stringify(sv));
// 5. the minimap and the city map show them
await page.evaluate(() => window.SK.openBigmap(true)).catch(() => {});
await page.waitForTimeout(1500);
await shot('6-map');
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
