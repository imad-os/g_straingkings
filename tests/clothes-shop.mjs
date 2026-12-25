// The clothes shops (0.16.27): 30 in the city on the maps, a shop's room (rails, shelves, mannequins, the mirror), the fitting
// room's screen (categories, trying on, buying, wearing, the money), hats / glasses / a watch on him, the phone case, the save.
// SDK=... node tests/clothes-shop.mjs <out>
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url); const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SDK = process.env.SDK, OUT = process.argv[2] || 'shots';
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : f.endsWith('.css') ? 'text/css' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', e => errs.push(String(e)));
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
let fails = 0; const check = (n, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + n.padEnd(40) + ' ' + (info || '')); if (!ok) fails++; };
const LANG = process.env.LANG2 || 'en';
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=0&res=4&tod=0&weather=clear&nosound&lang=${LANG}`);
await page.waitForFunction(() => window.SK && window.SK.player.on && !SK.LOAD.on, null, { polling: 1000, timeout: 300000 });
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, timeout: 120000 });
// 30 shops, spread
const L = await page.evaluate(() => { const L = SK.SHOPS.filter(S => S.kind === 'clothes'); let dmin = 1e9; for (const a of L) for (const b of L) if (a !== b) dmin = Math.min(dmin, Math.hypot(a.x - b.x, a.z - b.z)); return { n: L.length, dmin: Math.round(dmin), first: L[0] && { id: L[0].id, x: L[0].px, z: L[0].pz, name: L[0].name.big, offer: L[0].offer.length } }; });
check('30 clothes shops', L.n === 30, JSON.stringify(L));
// outside: its front and its marker
await page.evaluate((f) => { SK.setClock && SK.setClock(12 * 60); SK.walkTo(f.x, f.z, 0); }, L.first);
await page.waitForFunction(() => !SK.LOAD.on && !SK.streamingBusy(), null, { polling: 1000, timeout: 120000 }).catch(() => {});
await page.waitForTimeout(6000); await shot('01-outside');
// inside
await page.evaluate((id) => SK.enterPlace(id), L.first.id);
await page.waitForFunction(() => SK.room.on && !SK.LOAD.on, null, { polling: 1000, timeout: 120000 });
await page.waitForTimeout(5000); await shot('02-inside');
// the fitting room
await page.evaluate(() => { SK.game.money = 20000; SK.openWardrobe(); });
await page.waitForTimeout(3000);
let st = await page.evaluate(() => ({ open: SK.wd.open, items: SK.wd.items.length, money: SK.game ? SK.game.money : null, wear: Object.assign({}, SK.clo.wear) }));
check('the fitting room opens', st.open && st.items > 0, JSON.stringify(st));
await shot('03-wardrobe'); console.log(await page.evaluate(() => { const e = document.querySelector('.wd-shop'), r = e.getBoundingClientRect(), x = document.elementFromPoint(r.x + 10, r.y + 4); return JSON.stringify({ r: [r.x, r.y, r.width, r.height], top: x && (x.id || x.className), font: getComputedStyle(e).fontFamily, col: getComputedStyle(e).color }); }));
// try kinds of tops: down through the list, screenshots of a few
const pick = async (cat, cut, col) => page.evaluate(([cat, cut, col]) => { while (SK.wd.cat !== cat) SK.wdInput('right'); const i = SK.wd.items.indexOf(cut + '.' + col); if (i < 0) return false; while (SK.wd.i !== i) SK.wdInput('down'); return true; }, [cat, cut, col]);
for (const [cat, cut, col, n] of [[0, 'hoodie', 'red', '04-hoodie'], [0, 'jacket', 'brown', '05-jacket'], [0, 'stripe', 'navy', '06-stripes'], [0, 'track', 'black', '07-track'], [1, 'shorts', 'beige', '08-shorts'], [3, 'djellaba', 'cream', '09-djellaba']]) {
    const ok = await pick(cat, cut, col); await page.waitForTimeout(1500);
    if (ok) await shot(n); check('tried on: ' + cut, ok, '');
}
// buy a shirt and wear it
const m0 = await page.evaluate(() => SK.game.money);
await pick(0, 'shirt', 'sky'); await page.evaluate(() => SK.wdInput('confirm')); await page.waitForTimeout(800);
st = await page.evaluate(() => ({ own: !!SK.clo.own['shirt.sky'], wear: SK.clo.wear.tops }));
const m1 = await page.evaluate(() => SK.game.money); check('bought and wearing a shirt', st.own && st.wear === 'shirt.sky' && m1 < m0, JSON.stringify(st) + ' ' + m0 + ' -> ' + m1);
// accessories: a cap, sunglasses, a watch; buy them
for (const [cat, cut, col] of [[4, 'cap', 'red'], [5, 'sun', 'black'], [6, 'wsteel', 'silver']]) { await pick(cat, cut, col); await page.evaluate(() => SK.wdInput('confirm')); await page.waitForTimeout(600); }
await pick(1, 'jeans', 'black'); await page.evaluate(() => SK.wdInput('confirm'));
await page.waitForTimeout(2000); await shot('10-outfit');
st = await page.evaluate(() => ({ wear: Object.assign({}, SK.clo.wear), own: Object.keys(SK.clo.own).length }));
check('the outfit worn', st.wear.hats === 'cap.red' && st.wear.glasses === 'sun.black' && st.wear.watches === 'wsteel.silver' && st.wear.bottoms === 'jeans.black', JSON.stringify(st));
// turn him (CH +)
await page.evaluate(() => { SK.wdInput('pageUp'); SK.wdInput('pageUp'); SK.wdInput('pageUp'); }); await page.waitForTimeout(1500); await shot('11-turned');
// leave: what was tried goes back, the bought stays
await pick(0, 'hoodie', 'black'); await page.waitForTimeout(300);
await page.evaluate(() => SK.wdInput('cancel')); await page.waitForTimeout(1500);
st = await page.evaluate(() => ({ open: SK.wd.open, top: SK.clo.wear.tops, col: Array.from(SK.player.P.col.slice(4, 8)) }));
check('leaving keeps what was bought', !st.open && st.top === 'shirt.sky', JSON.stringify(st));
await shot('12-after');
// the save
const sv = await page.evaluate(() => { SK.saveGame(); const s = MyPC.load('auto', null); return s && s.cl; });
check('in the save', !!sv && sv.o.includes('cap.red'), JSON.stringify(sv).slice(0, 200));
check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close();
