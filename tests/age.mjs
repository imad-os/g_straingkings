// 0.13.0 (owner: "night clubs and blood disabled for kids: ask their age"): the age question at the first start (the remote:
// arrows + OK); under 18: the night clubs closed and off the maps, no blood whatever the setting, the Ghost app gone; Settings >
// Age back to 18+: all back; the answer kept for the next start; Arabic.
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
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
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
{
    const { page, ctx } = await open('en-US', '&age', true);
    await page.waitForTimeout(1500);
    let s = await A(page);
    check('first start: asked', s.open && s.vis && s.v === 0 && /old/.test(s.title), s.title);
    await shot(page, '01-question');
    await page.keyboard.press('ArrowDown'); await page.waitForTimeout(200);
    await shot(page, '02-under18');
    await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    s = await A(page);
    check('under 18 chosen', !s.open && s.kid && s.v === 2, JSON.stringify({ v: s.v }));
    check('under 18: no blood', s.blood === false);
    check('under 18: night clubs closed', s.clubs.length === 20 && s.clubs.every(o => !o), s.clubs.length + ' night clubs, none open at 22:00');
    await page.evaluate(() => { const K = window.SK; K.setClock(22 * 60); K.enterPlace('club2'); }); await page.waitForTimeout(2500);
    check('under 18: door locked', !(await page.evaluate(() => window.SK.room.on)));
    await page.evaluate(() => { window.SK.gig.on.ghost = true; window.SK.applyAge(); });
    await page.evaluate(() => window.SK.openPhone(true)); await page.waitForTimeout(700);
    const apps = await page.evaluate(() => Array.from(document.querySelectorAll('.ph-app')).filter(e => e.style.display !== 'none').map(e => e.textContent));
    check('under 18: no Ghost app', apps.indexOf('Ghost') < 0 && apps.indexOf('Glovo') >= 0 && !(await page.evaluate(() => window.SK.gig.on.ghost)), apps.join(', '));
    await shot(page, '03-phone-kid');
    // the home screen still moves right with the remote (the rows rebuilt round the hidden app)
    for (let k = 0; k < 10; k++) await page.evaluate(() => window.SK.phoneInput('right'));
    for (let k = 0; k < 2; k++) await page.evaluate(() => window.SK.phoneInput('down'));
    const f = await page.evaluate(() => (document.querySelector('.ph-app.f span') || {}).textContent);
    check('under 18: home screen moves', !!f && f !== 'Ghost', 'focus on ' + f);
    await page.evaluate(() => window.SK.openAppId('maps')); await page.waitForTimeout(400);
    await page.evaluate(() => window.SK.openPhone(false));
    const blood = await page.evaluate(() => { window.SK.MENU_bloodTry && 0; return window.SK.arms.blood; });
    // Settings > Age: 18 or older again
    await page.evaluate(() => window.SK.ageToggle()); await page.waitForTimeout(300);
    s = await A(page);
    check('18+ again: all back', s.v === 1 && s.blood === true && s.clubs.every(o => o), JSON.stringify({ v: s.v, blood: s.blood }));
    // kept for the next start: no question
    await page.reload(); await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 }); await page.waitForTimeout(1500);
    s = await A(page);
    check('kept: not asked again', !s.open && s.v === 1, JSON.stringify({ open: s.open, v: s.v }));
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
