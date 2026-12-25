// 0.13.0 (owner: "night clubs and blood disabled for kids: ask their age"): the age question at the first start (the remote:
// arrows + OK); under 18: the night clubs closed and off the maps, no blood whatever the setting, the Ghost app gone; Settings >
// Age back to 18+: all back; the answer kept for the next start; Arabic.
// 0.31.0: three groups (under 16: no romance; 16 or 17: romance, nothing adult; 18+), under 16 first and the default for an
// answer saved by an earlier version.
//   SDK=/path/to/mypc-sdk.js node tests/age.mjs <out folder>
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
const ph = (page) => page.evaluate(() => { const K = window.SK, n = K.nav; return { open: K.phone.open, nav: n.on, name: n.name, rn: n.rn, walk: n.walk, left: Math.round(n.left), eta: Math.round(n.eta), turn: n.turn, off: Math.round(n.off), ver: n.ver,
    title: (document.querySelector('.ph-head b') || {}).textContent, rows: Array.from(document.querySelectorAll('.ph-row .tx b')).map(e => e.textContent), f: (document.querySelector('.ph-row.f .tx b') || {}).textContent || '',
    banner: document.querySelector('.ph-nav') && document.querySelector('.ph-nav').style.display !== 'none' ? document.querySelector('.ph-nav').textContent : '', note: (document.querySelector('.ph-note') || {}).textContent || '' }; });
async function pickRow(page, re, max) { for (let i = 0; i < (max || 20); i++) { const s = await ph(page); if (re.test(s.f)) return true; await page.evaluate(() => window.SK.phoneInput('down')); } return false; }
async function simWait(page, sec) { const t0 = await page.evaluate(() => window.SK.world.time); for (let k = 0; k < 400; k++) { await page.waitForTimeout(200); if ((await page.evaluate(() => window.SK.world.time)) - t0 >= sec) break; } }



const A = (page) => page.evaluate(() => { const K = window.SK, q = document.getElementById('ageq'); return { open: K.AGEQ.open, vis: !!q && q.style.display !== 'none', v: K.age.v, kid: K.age.kid, blood: K.arms.blood, ghost: K.gig.on.ghost,
    clubs: K.SHOPS.filter(S => S.tpl === 'club').map(S => K.isOpen(S, 22 * 60)), title: q ? q.querySelector('b').textContent : '' }; });
const R = (page) => page.evaluate(() => { const K = window.SK, r = K.rel; return { v: K.age.v, love: K.age.love, there: !!(r.A && r.A.on), talk: !!K.salmaP(), pt: !!r.pt, date: !!r.date, offer: !!K.partnerOffer(), met: r.met, stage: r.stage }; });
const salmaRows = async (page) => { await page.evaluate(() => { window.SK.openPhone(true); window.SK.openAppId('msg'); }); await page.waitForTimeout(700); const rows = (await ph(page)).rows; return rows; };
const close = (page) => page.evaluate(() => window.SK.openPhone(false));
// her café in the evening, he 45 m off
const atCafe = async (page) => { await page.evaluate(() => { const K = window.SK, S = K.cafeOf(); K.setClock(19 * 60); K.walkTo(S.px + 45, S.pz + 8, 0); }); await page.waitForTimeout(1500); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 90000 }).catch(() => {}); await simWait(page, 4); };
const toggle = async (page) => { await page.evaluate(() => window.SK.ageToggle()); await page.waitForTimeout(500); };
{
    const { page, ctx } = await open('en-US', '&age', true);
    await page.waitForTimeout(1500);
    let s = await A(page);
    const btn = await page.evaluate(() => Array.from(document.querySelectorAll('#ageq .ageq-b i')).map(e => e.textContent + (e.classList.contains('f') ? ' *' : '')));
    check('first start: asked, three groups', s.open && s.vis && s.v === 0 && btn.join('|') === 'Under 16 *|16 or 17|18 or older', btn.join(' | '));
    check('before an answer: nothing adult', s.kid && s.blood === false);
    await shot(page, '01-question');
    await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    s = await A(page);
    check('under 16 (the default) chosen', !s.open && s.kid && s.v === 2, JSON.stringify({ v: s.v }));
    check('under 16: no blood', s.blood === false);
    check('under 16: night clubs closed', s.clubs.length === 20 && s.clubs.every(o => !o), s.clubs.length + ' night clubs, none open at 22:00');
    await page.evaluate(() => { window.SK.gig.on.ghost = true; window.SK.applyAge(); window.SK.openPhone(true); }); await page.waitForTimeout(700);
    const apps = await page.evaluate(() => Array.from(document.querySelectorAll('.ph-app')).filter(e => e.style.display !== 'none').map(e => e.textContent));
    check('under 16: no Ghost app', apps.indexOf('Ghost') < 0 && apps.indexOf('Glovo') >= 0, apps.join(', '));
    await close(page);
    await atCafe(page);
    let r = await R(page); check('under 16: she is not at the café', !r.love && !r.there && !r.talk, JSON.stringify(r));
    await shot(page, '02-cafe-under16');
    // 16 or 17: romance, nothing adult
    await toggle(page); s = await A(page);
    check('16 or 17: still nothing adult', s.v === 3 && s.kid && s.blood === false && s.clubs.every(o => !o), JSON.stringify({ v: s.v, blood: s.blood }));
    await atCafe(page);
    r = await R(page); check('16 or 17: she is at the café', r.love && r.there, JSON.stringify(r));
    await shot(page, '03-cafe-16');
    // together, a message from her, and she walks with him; then under 16: all of it gone
    await page.evaluate(() => { const K = window.SK, r = K.rel; r.met = true; r.stage = 3; r.love = 80; r.trust = 70; K.wu.th.salma = [{ k: 'rl_hi', m: 600 }]; K.wu.order.unshift('salma'); K.wu.ver++; });
    await page.waitForTimeout(500);
    let rows = await salmaRows(page); check('16 or 17: her messages', rows.some(x => /Salma/.test(x)), rows.join(', '));
    await shot(page, '04-whatup-16'); await close(page);
    const club = await page.evaluate(() => window.SK.askOut('club')); check('16 or 17: no club date', club === 'no', String(club));
    await page.evaluate(() => { window.SK.rel.date = null; window.SK.askPartner(); }); await simWait(page, 20);
    r = await R(page); check('16 or 17: she can come along', r.pt, JSON.stringify(r));
    await toggle(page); await toggle(page); s = await A(page);                 // (-> 18+ -> under 16)
    await simWait(page, 3); r = await R(page);
    check('back to under 16: all of it stops', s.v === 2 && !r.there && !r.talk && !r.pt && !r.date && !r.offer, JSON.stringify(r));
    const asks = await page.evaluate(() => { const K = window.SK; return [K.askOut('dinner'), K.sendSweet(), K.sendGift(0), K.relNear()]; });
    check('under 16: nothing can be asked', asks[0] === 'none' && asks[1] === false && asks[2] === 'day' && asks[3] === '', JSON.stringify(asks));
    rows = await salmaRows(page); check('under 16: her thread is gone', !rows.some(x => /Salma/.test(x)) && rows.length === 1, rows.join(', '));
    const obj = await page.evaluate(() => (document.querySelector('#hud .ply .obj') || {}).textContent || ''); check('under 16: no "Meet Salma" left', !/Salma/.test(obj), obj);
    await shot(page, '05-whatup-under16'); await close(page);
    await atCafe(page); r = await R(page); check('under 16, met before: not there', !r.there && !r.talk, JSON.stringify(r));
    await page.evaluate(() => window.SK.openMenu(true)); await toggle(page); await toggle(page);
    s = await A(page);
    check('18+ again: all back', s.v === 1 && s.blood === true && s.clubs.every(o => o), JSON.stringify({ v: s.v, blood: s.blood }));
    await page.reload(); await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 }); await page.waitForTimeout(1500);
    s = await A(page);
    check('kept: not asked again', !s.open && s.v === 1, JSON.stringify({ open: s.open, v: s.v }));
    // an answer saved by an earlier version (18+, Mature on): under 16 now, not asked
    await page.evaluate(() => MyPC.save('age', { v: 1, m: 1 })); await page.waitForTimeout(1200);
    await page.reload(); await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 }); await page.waitForTimeout(1500);
    s = await A(page); const m = await page.evaluate(() => [window.SK.age.m, window.SK.age.love]);
    check('existing player: under 16 by default', !s.open && s.v === 2 && s.blood === false && !m[0] && !m[1], JSON.stringify({ v: s.v, m, open: s.open }));
    await ctx.close();
}
{
    const { page, ctx } = await open('ar', '&age', true);
    await page.waitForTimeout(1500);
    const s = await A(page);
    check('arabic', s.open && /عمرك/.test(s.title), s.title);
    await shot(page, '04-ar');
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
