// 0.14.1 (owner: "the text on the phone is very small; accept / OK and cancel easy to spot on a TV from the couch; the missions
// in the menu too"): the phone's text at TV size, accept green and decline red as buttons, the A / B keys coloured in the hint,
// Pause menu > Missions (en / ar). Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/phoneui.mjs <out folder>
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
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });   // (0.48.0: the PC's graphics chip by default)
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

for (const L of ['en-US', 'ar']) {
    const { page, ctx } = await open(L, '', true);
    const tag = L.slice(0, 2);
    await page.evaluate(() => window.SK.openAppId('yummo')); await page.waitForTimeout(500);
    await page.evaluate(() => { if (!window.SK.gig.on.yummo) window.SK.phoneInput('confirm'); }); await page.waitForTimeout(300);
    const O = await page.evaluate(() => { const O = window.SK.gigOffer('yummo', 'food'); return O && { from: O.from }; });
    await page.waitForTimeout(900);
    if (O) await pickRow(page, new RegExp(O.from.replace(/[()]/g, '.')));
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(700);
    await page.waitForTimeout(2500); await shot(page, tag + '-01-offer');
    const ui = await page.evaluate(() => { const px = (sel) => { const e = document.querySelector(sel); return e ? parseFloat(getComputedStyle(e).fontSize) : 0; };
        return { row: px('.ph-row .tx b'), sub: px('.ph-card span'), head: px('.ph-head b'), ok: document.querySelectorAll('.ph-row.btn.good').length, no: document.querySelectorAll('.ph-row.btn.warn').length,
            keys: [...document.querySelectorAll('.ph-hint .hk b')].map(b => b.className + ':' + b.textContent).join(' '), okBg: (() => { const e = document.querySelector('.ph-row.btn.good'); return e ? getComputedStyle(e).backgroundImage.slice(0, 40) : ''; })() }; });
    check(tag + ': phone text at TV size', ui.row >= 17 && ui.sub >= 13 && ui.head >= 28, JSON.stringify(ui));
    check(tag + ': accept green, decline red', ui.ok >= 1 && ui.no >= 1 && /gradient/.test(ui.okBg), JSON.stringify(ui));
    check(tag + ': A / B keys coloured', /ok:/.test(ui.keys) && /no:/.test(ui.keys), ui.keys);
    await page.evaluate(() => window.SK.openPhone(false)); await page.waitForTimeout(500);
    await page.evaluate(() => window.SK.openMenu(true)); await page.waitForTimeout(800);
    const rows = await page.evaluate(() => [...document.querySelectorAll('.gm-list .gm-item .l')].map(e => e.textContent));
    await page.keyboard.press('ArrowDown'); await page.waitForTimeout(400); await page.keyboard.press('Enter'); await page.waitForTimeout(1200);
    const scr = await page.evaluate(() => (document.querySelector('.gm-title, .gm-head h1, .gm-card h2') || {}).textContent || document.querySelector('#menu') && document.querySelector('#menu').innerText.slice(0, 80));
    await shot(page, tag + '-02-menu-missions');
    check(tag + ': Pause menu > Missions', rows[1] === (tag === 'ar' ? 'المهام' : 'Missions') && /Missions|المهام/.test(scr || ''), rows.join(' | ') + ' -> ' + (scr || '').replace(/\n/g, ' ').slice(0, 60));
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
