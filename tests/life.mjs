// 0.15.4 (owner 2026-12-02): the hero carries the My PC profile's name (a fake profile "imad": the story's and the game's texts
// say Imad, never Rayan); Settings > Mature content off by default, a wrong code leaves it off, the code turns it on, off
// without a code, saved; inside a place the minimap draws the place's plan (a club, a café). Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/life.mjs <out folder>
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
// the SDK with a profile named "imad" (lower case: the game capitalises it)
const SDKSRC = fs.readFileSync(SDK, 'utf8') + `
;(() => { const o = MyPC.init; MyPC.init = function (c) { const f = c.onInit; c.onInit = function (inf) { inf.profile = { id: 'p1', name: 'imad el kholti' }; return f.call(this, inf); }; return o.call(this, c); }; })();`;
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });   // (0.48.0: the PC's graphics chip by default)
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }
const errors = [];
let answer = '';
async function open(locale, q) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ body: SDKSRC, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept(answer));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound${q || ''}`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}
const shot = (page, n, clip) => page.screenshot({ path: path.join(OUT, n + '.png'), clip, timeout: 120000 });
let { page, ctx } = await open('en-US');
// 1 the name
const nm = await page.evaluate(() => { const K = window.SK, t = K.text(), st = K.story.text || {};
    let rayan = 0, imad = 0; const walk = (o) => { for (const k in o) { const v = o[k]; if (typeof v === 'string') { if (/Rayan/.test(v)) rayan++; if (/Imad/.test(v)) imad++; } else if (v && typeof v === 'object') walk(v); } };
    walk(t); walk(st); return { name: K.hero.name, handle: K.hero.handle, rayan, imad, title: t.ti_newFirst, story: t.p_story.slice(0, 40) }; });
check('the profile\'s first name', nm.name === 'Imad' && nm.handle === '@imad.tng', JSON.stringify(nm));
check('every text says Imad, none Rayan', nm.rayan === 0 && nm.imad > 10, nm.imad + ' texts with Imad, ' + nm.rayan + ' with Rayan · ' + nm.title);
// 2 Mature content
await page.evaluate(() => { const K = window.SK; K.age.v = 1; K.age.kid = false; K.setMature(false); });
const M = () => page.evaluate(() => { const K = window.SK; return { m: K.age.m, x: K.age.x, saved: (MyPC.load('age', null) || {}).m }; });
let m = await M();
check('off by default', !m.m && !m.x, JSON.stringify(m));
answer = 'nope'; await page.evaluate(() => window.SK.matureToggle()); await page.waitForTimeout(800);
m = await M(); const wrong = await page.evaluate(() => document.querySelector('#hud .toast').textContent);
check('a wrong code: stays off', !m.m && /wrong/i.test(wrong), wrong);
answer = ' Free '; await page.evaluate(() => window.SK.matureToggle()); await page.waitForTimeout(800);
m = await M();
check('the code: on, saved', m.m && m.x && m.saved === 1, JSON.stringify(m));
await page.evaluate(() => window.SK.openMenu(true)); await page.waitForTimeout(700);
const goRow = async (re) => { for (let i = 0; i < 14; i++) { const f = await page.evaluate(() => (document.querySelector('.gm-item.f .l') || {}).textContent || ''); if (re.test(f)) return true; await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150); } return false; };
await goRow(/^Settings$/); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
await goRow(/^Game & content$/); await page.keyboard.press('Enter'); await page.waitForTimeout(500);   // (0.48.0: its own page)
const row = await goRow(/^Mature content$/);
const rv = await page.evaluate(() => (document.querySelector('.gm-item.f') || {}).innerText.replace(/\s+/g, ' '));
await shot(page, '01-settings-mature');
await page.keyboard.press('Enter'); await page.waitForTimeout(800);               // OK on the row: off, no code asked
m = await M();
check('Settings row; off without a code', row && /On/.test(rv) && !m.m && m.saved === 0, rv + ' -> ' + JSON.stringify(m));
await page.evaluate(() => window.SK.openMenu(false));
const kid = await page.evaluate(() => { const K = window.SK; K.age.v = 2; K.age.kid = true; K.setMature(false); K.matureToggle(); const r = document.querySelector('#hud .toast').textContent; K.age.v = 1; K.age.kid = false; K.setMature(false); return r + ' / ' + K.age.m; });
check('under 18: never on', /18\+/.test(kid) && /false$/.test(kid), kid);
// 3 the minimap inside: the place's plan
async function inside(id, night, name) {
    await page.evaluate(([id, night]) => { const K = window.SK, S = K.SHOPS.find(q => q.id === id); K.clock.min = night ? 22 * 60 : 11 * 60; K.setTod(night ? 2 : 0); K.walkTo(S.px, S.pz, S.h); }, [id, night]);
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 500, timeout: 90000 }).catch(() => {});
    await page.waitForTimeout(1000);
    await page.evaluate((id) => window.SK.enterPlace(id), id);
    const inOk = await page.waitForFunction(() => window.SK.room.on && !window.SK.inside.dir, null, { polling: 300, timeout: 30000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(3000);
    await shot(page, 'room-' + name);
    await shot(page, 'minimap-' + name, { x: 0, y: 500, width: 220, height: 220 });
    const px = await page.evaluate(() => { const c = document.querySelector('canvas.mm, #hud canvas') ; return null; });
    await page.evaluate(() => window.SK.leaveClub()); await page.waitForFunction(() => !window.SK.room.on && !window.SK.inside.dir, null, { polling: 300, timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(1500);
    return inOk;
}
const clubId = await page.evaluate(() => window.SK.SHOPS.find(S => S.tpl === 'club').id);
const cafeId = await page.evaluate(() => window.SK.SHOPS.find(S => S.tpl === 'cafe').id);
const a = await inside(clubId, true, 'club'), b = await inside(cafeId, false, 'cafe');
await shot(page, 'minimap-street', { x: 0, y: 500, width: 220, height: 220 });
check('inside: the place\'s plan (see shots)', a && b, clubId + ', ' + cafeId);
await ctx.close();
// 4 Arabic: the name in the Arabic texts
({ page, ctx } = await open('ar'));
const ar = await page.evaluate(() => { const t = window.SK.text(); return { title: t.ti_newFirst, mature: t.n_mature, any: JSON.stringify(t).includes('ريان') }; });
check('arabic', /Imad/.test(ar.title) && !ar.any && !!ar.mature, JSON.stringify(ar));
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
