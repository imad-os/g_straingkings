// 0.10.1: the phone, stage B (docs/phone_funcs.md 3, 4): WAiNK reads the vehicle in the middle of the screen off its own data
// (style, paint, condition, the export list, the ratings), the remote turns him to aim; the Cop Scanner writes the police's
// real events (the stars, units sent, the search called off) with street names, lists the units near him, notifies.
//   SDK=/path/to/mypc-sdk.js node tests/phone2.mjs <out folder>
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
async function open(locale) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const rows = (page) => page.evaluate(() => ({ title: (document.querySelector('.ph-head b') || {}).textContent, card: (document.querySelector('.ph-card') || {}).textContent || '',
    rows: Array.from(document.querySelectorAll('.ph-row')).map(e => e.textContent), aim: (document.querySelector('.wk-aim') || {}).textContent || '', note: (document.querySelector('.ph-note') || {}).textContent || '' }));
async function simWait(page, sec) { const t0 = await page.evaluate(() => window.SK.world.time); for (let k = 0; k < 600; k++) { await page.waitForTimeout(200); if ((await page.evaluate(() => window.SK.world.time)) - t0 >= sec) break; } }
async function app(page, i) { await page.evaluate((i) => { const K = window.SK; K.openPhone(true); for (let k = 0; k < 6; k++) K.phoneInput('left'); K.phoneInput('up'); for (let k = 0; k < i; k++) K.phoneInput('right'); K.phoneInput('confirm'); }, i); await page.waitForTimeout(500); }

for (const lang of ['en-US', 'ar']) {
    const { page, ctx } = await open(lang);
    const en = lang === 'en-US';
    // ---------------------------------------------------------------- WAiNK: stand 9 m from the nearest parked car, facing it
    const car = await page.evaluate(() => {
        const K = window.SK, p = K.player, P = K.world.cars.parked; let best = null, bd = 1e9;
        for (const c of P) { if (c.style !== 'hatch' && c.style !== 'sedan') continue; const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = c; } }
        if (!best) return null;
        const hx = Math.sin(best.h + 1.57), hz = Math.cos(best.h + 1.57), x = best.x + hx * 9, z = best.z + hz * 9, h = Math.atan2(best.x - x, best.z - z);
        K.placePlayer(x, z, h); window.__car = best; return { style: best.style, x: best.x, z: best.z };
    });
    await simWait(page, 1.2);
    await app(page, 2); await simWait(page, 1); await page.waitForTimeout(500);
    let r = await rows(page);
    check(lang + ': WAiNK reads the car', r.title === 'WAiNK' && /Ranel/.test(r.card) && r.rows.length >= 8, r.card + ' · ' + r.rows.slice(0, 4).join(' | '));
    check(lang + ': the aim shows it', r.aim.length > 0, r.aim);
    await shot(page, 'wink-' + lang);
    // on today's export list, damaged
    await page.evaluate(() => { const K = window.SK, c = window.__car, J = K.jobs; c.hp = 40; J.wanted[0].si = ['hatch', 'sedan', 'van', 'pickup', 'suv'].indexOf(c.style); J.wanted[0].p = K.PAINTS.indexOf(c.c) >= 0 ? K.PAINTS.indexOf(c.c) : 0; J.wanted[0].price = 1234; });
    await simWait(page, 0.6); await page.waitForTimeout(400); r = await rows(page);
    check(lang + ': condition and the export list', r.rows.some(x => /40%/.test(x)) && r.rows.some(x => /1234/.test(x)), r.rows.slice(1, 4).join(' | '));
    // the remote: ◀ ▶ turn him (the aim moves off the car)
    const h0 = await page.evaluate(() => window.SK.player.h); await page.evaluate(() => { window.SK.phoneInput('left'); window.SK.phoneInput('left'); }); const h1 = await page.evaluate(() => window.SK.player.h);
    check(lang + ': the remote turns him to aim', Math.abs(h1 - h0) > 0.3, (h1 - h0).toFixed(2) + ' rad');
    await page.evaluate(() => { window.SK.phoneInput('cancel'); }); await page.waitForTimeout(300);
    // ---------------------------------------------------------------- the Cop Scanner: two stars, units sent, the search called off
    await page.evaluate(() => { const K = window.SK; K.openPhone(false); K.setWanted(2); K.player.hp = 1e6; });
    await simWait(page, 14);
    await page.evaluate(() => { const K = window.SK; K.heat.unseen = 999; });
    await simWait(page, 1.5); await page.waitForTimeout(500);
    const note = (await rows(page)).note;
    await app(page, 3); await page.waitForTimeout(400); r = await rows(page);
    const msgs = r.rows.filter((x, i) => i >= 2); console.log('     log: ' + (await page.evaluate(() => window.SK.scan.log.map(e => e.k).join(','))));
    check(lang + ': Cop Scanner messages', /Scanner|ماسح/.test(r.title) && msgs.length >= 3, msgs.slice(0, 4).join(' || '));
    check(lang + ': a notification for the search', note.length > 0, note);
    await shot(page, 'cops-' + lang);
    await page.evaluate(() => { const K = window.SK; K.setWanted(3); }); await simWait(page, 10);
    await page.evaluate(() => { window.SK.phoneInput('confirm'); }); await page.waitForTimeout(400); r = await rows(page);
    check(lang + ': units near him', /Units|الوحدات/.test(r.title) && r.rows.length >= 1 && !/Quiet|هدوء/.test(r.rows[0]), r.rows.slice(0, 3).join(' | '));
    await shot(page, 'units-' + lang);
    await page.evaluate(() => { const K = window.SK; K.resetPolice(); K.openPhone(false); });
    await ctx.close();
}
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
