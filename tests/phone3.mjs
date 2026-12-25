// 0.10.2: the phone, stage C (docs/phone_funcs.md 5-7): WhatUp (the next mission's giver writes the briefing with its place,
// "On my way" puts it on the GPS; a mission passed: his last line, the next giver calls; answer / missed), BuckMe (every real
// change of his money with why, the business's takings), Snapmatic (posts from the police radio, the weather and the hour; a
// post's like, the GPS to it, a profile to follow), all of it in the save, in English and Arabic.
//   SDK=/path/to/mypc-sdk.js node tests/phone3.mjs <out folder>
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(36) + ' ' + (info || '')); if (!ok) fails++; }
const errors = [];
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const st = (page) => page.evaluate(() => ({ title: (document.querySelector('.ph-head b') || {}).textContent || '', card: (document.querySelector('.ph-card') || {}).textContent || '',
    rows: Array.from(document.querySelectorAll('.ph-row')).map(e => e.textContent), note: (document.querySelector('.ph-note') || {}).textContent || '', open: window.SK.phone.open }));
async function simWait(page, sec) { const t0 = await page.evaluate(() => window.SK.world.time); for (let k = 0; k < 900; k++) { await page.waitForTimeout(200); if ((await page.evaluate(() => window.SK.world.time)) - t0 >= sec) break; } }
async function app(page, i) { await page.evaluate((i) => window.SK.openAppId({ 4: 'msg', 5: 'bank', 6: 'snap' }[i]), i); await page.waitForTimeout(500); }
async function pick(page, re) { for (let k = 0; k < 30; k++) await page.evaluate(() => window.SK.phoneInput('up')); for (let i = 0; i < 30; i++) { const f = await page.evaluate(() => (document.querySelector('.ph-row.f') || {}).textContent || ''); if (re.test(f)) return true; await page.evaluate(() => window.SK.phoneInput('down')); } return false; }

for (const lang of ['en-US', 'ar']) {
    const en = lang === 'en-US';
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: lang });
    const page = await ctx.newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&story=1&gfx=2&res=5&tod=0&weather=clear&nosound`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on && window.SK.story.data, null, { polling: 1000, timeout: 300000 });
    await page.waitForTimeout(2500); await simWait(page, 1);
    // ---------------------------------------------------------------- WhatUp: the next mission's invitation
    await app(page, 4); let s = await st(page);
    check(lang + ': WhatUp chats', s.rows.length >= 1 && !/No messages|لا رسائل/.test(s.rows[0]), s.rows.slice(0, 3).join(' | '));
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(400); s = await st(page);
    check(lang + ': the briefing with its place', s.rows.length >= 3 && s.rows.some(r => /On my way|أنا في الطريق/.test(r)), s.rows.slice(0, 3).join(' | '));
    await shot(page, 'thread-' + lang);
    await pick(page, /On my way|أنا في الطريق/); await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(400);
    let nv = await page.evaluate(() => { const n = window.SK.nav, r = n.recent[0] || {}; return { on: n.on, k: r.k, n: r.n, me: (window.SK.wu.th.ilyas || []).slice(-1)[0].k }; });
    check(lang + ': "On my way" sets the GPS', nv.k === 'mission' && nv.me === 'wu_onWay', JSON.stringify(nv));
    // a mission passed: its giver's last line; the next one's giver calls
    await page.evaluate(() => { const K = window.SK; K.openPhone(false); K.story.idx = 2; });
    await simWait(page, 1); await page.waitForTimeout(400); s = await st(page);
    check(lang + ': the next giver calls', !!(await page.evaluate(() => window.SK.wu.call)) && s.note.length > 0, s.note);
    await page.evaluate(() => window.SK.openPhone(true)); await page.waitForTimeout(400); s = await st(page);
    check(lang + ': the call screen on opening', /Answer|رد/.test(s.rows.join('|')), s.card + ' · ' + s.rows.join(' | '));
    await shot(page, 'call-' + lang);
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(400); s = await st(page);
    check(lang + ': answered: the thread', s.rows.length >= 2 && !(await page.evaluate(() => window.SK.wu.call)), s.title + ' · ' + s.rows.slice(-3).join(' | '));
    // a missed call
    await page.evaluate(() => { const K = window.SK; K.openPhone(false); K.wuCall('anouar', 2, 3); }); await simWait(page, 4.5);
    const missed = await page.evaluate(() => { const L = window.SK.wu.th.anouar || []; return L.length ? L[L.length - 1].k : ''; });
    check(lang + ': a missed call', missed === 'wu_missed', missed);
    // ---------------------------------------------------------------- BuckMe: real changes of his money
    await page.evaluate(() => { const K = window.SK; K.shops.owned.zarqa = true; const Z = K.SHOPS.find(q => q.id === 'zarqa'); Z.cash = 340; K.game.money += 1200; });
    let seenNote = ''; for (let k = 0; k < 40 && !/1,200/.test(seenNote); k++) { await page.waitForTimeout(500); seenNote = (await st(page)).note; }
    check(lang + ': a payment notified', /1,200/.test(seenNote), seenNote);
    await app(page, 5); s = await st(page);
    const money = await page.evaluate(() => window.SK.game.money), safe = await page.evaluate(() => window.SK.SHOPS.find(q => q.id === 'zarqa').cash);   // (the safe fills by ~12 DH a second)
    check(lang + ': BuckMe: the cash and the log', s.card.replace(/[^0-9]/g, '').indexOf(String(money)) >= 0 && s.rows.some(r => /1,200/.test(r)) && s.rows.some(r => { const m = /(\d[\d,]*) (DH|درهم)/.exec(r), v = m ? +m[1].replace(/,/g, '') : 0; return v >= 340 && v <= safe + 1 && v > safe - 60; }), s.card + ' · ' + s.rows.slice(0, 4).join(' | '));
    await shot(page, 'bank-' + lang);
    // ---------------------------------------------------------------- Snapmatic: posts from the police radio, the weather, the hour
    await page.evaluate(() => { const K = window.SK; K.openPhone(false); K.setWanted(2); K.player.hp = 1e6; K.setClock(K.clock.min + 60); K.weather.ver++; });
    await simWait(page, 75);
    await page.evaluate(() => { const K = window.SK; K.resetPolice(); });
    const np = await page.evaluate(() => window.SK.sn.posts.map(P => P.k).join(','));
    check(lang + ': posts from what happened', np.length > 0, np);
    await app(page, 6); s = await st(page);
    check(lang + ': Snapmatic feed', s.rows.length >= 3, s.rows.slice(1, 4).join(' | '));
    await shot(page, 'snap-' + lang);
    await pick(page, /·.*♥/); await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(300);
    s = await st(page); const l0 = s.rows[0];
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(300); s = await st(page);
    check(lang + ': like a post', s.rows[0] !== l0, l0 + ' -> ' + s.rows[0]);
    await shot(page, 'post-' + lang);
    await page.evaluate(() => { window.SK.phoneInput('down'); window.SK.phoneInput('down'); window.SK.phoneInput('confirm'); }); await page.waitForTimeout(300);
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(300);
    const fol = await page.evaluate(() => Object.keys(window.SK.sn.follow).filter(k => window.SK.sn.follow[k]).length);
    check(lang + ': follow a profile', fol === 1, fol + ' followed');
    // ---------------------------------------------------------------- the save
    const sv = await page.evaluate(() => { window.SK.savePhone(); const o = MyPC.load('phone', null); return { w: o && o.w ? Object.keys(o.w.th).length : 0, b: o && o.b ? o.b.length : 0, s: o && o.s ? o.s.p.length : 0, size: JSON.stringify(o).length }; });
    check(lang + ': in the save', sv.w >= 2 && sv.b >= 1 && sv.s >= 1 && sv.size < 16000, JSON.stringify(sv));
    await ctx.close();
}
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
