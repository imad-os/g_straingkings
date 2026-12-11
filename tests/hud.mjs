// 0.8.5 (owner 2026-11-30): the title screen (Continue / New game / Settings over the city from the air), the new HUD (the
// minimap in an accent ring bottom left; clock, money, health, stars and a weapon box top right) and Settings > HUD (size,
// accent colour for the HUD and the menus, each part on / off, the street name off by default). Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/hud.mjs <out folder>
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(28) + ' ' + (info || '')); if (!ok) fails++; }
const shot = (page, f) => page.screenshot({ path: path.join(OUT, f), timeout: 120000 }).catch(e => console.log('     (no picture ' + f + ': ' + e.message.split('\n')[0] + ')'));
const key = async (page, k, n) => { for (let i = 0; i < (n || 1); i++) { await page.keyboard.press(k); await page.waitForTimeout(160); } };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-GB' });
async function open(q, c) {
    const page = await (c || ctx).newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => window.SK && window.SK.menuState && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.mouse.click(640, 360).catch(() => {});
    await page.waitForTimeout(3000);
    return page;
}
const T0 = Date.now();
// 1. a first start: the title screen, no Continue
let page = await open('dev&title&gfx=2&res=5&tod=1&weather=clear&nosound');
let st = await page.evaluate(() => ({ title: SK.menuState.title, top: SK.menuState.top, rows: [...document.querySelectorAll('.gm.title .gm-item .l')].map(e => e.textContent) }));
check('title screen', st.title && st.top, st.rows.join(' / '));
check('no Continue without a save', st.rows.length === 3 && st.rows[0] === 'New game');   // (0.40.0: New game, Police career, Settings)
await shot(page, '01-title-first.png');
// 2. Settings from the title, Back returns to it
await key(page, 'ArrowUp'); await key(page, 'Enter');   // (the last row)
st = await page.evaluate(() => document.querySelector('.gm-title').textContent);
await key(page, 'Escape');
let back = await page.evaluate(() => SK.menuState.top);
check('Settings, Back to title', /settings/i.test(st) && back, st);
// 3. New game: into play, the HUD
await key(page, 'ArrowDown'); await key(page, 'Enter');   // (back on Settings: down wraps to New game) await page.waitForTimeout(2500);
await page.evaluate(() => { SK.arms.have.fill(true); SK.arms.cur = 2; SK.arms.mag[2] = 12; SK.arms.ammo[2] = 36; SK.player.armour = 50; SK.setWanted(2); });
await page.waitForTimeout(2500);
st = await page.evaluate(() => ({ title: SK.menuState.open, hud: getComputedStyle(document.querySelector('#hud .ply')).display, where: getComputedStyle(document.querySelector('.ply-where')).display,
    stars: document.querySelectorAll('.heat i.on').length, hp: document.querySelector('.vit .hp b').textContent, ar: getComputedStyle(document.querySelector('.vit .ar')).display, wpn: document.querySelector('.wcol .wn').textContent }));
check('in play, HUD shown', !st.title && st.hud === 'block', JSON.stringify(st));
check('street name hidden (default)', st.where === 'none');
check('health, armour, stars, weapon', Number(st.hp) >= 100 && st.ar !== 'none' && st.stars === 2 && /pistol/i.test(st.wpn), JSON.stringify(st));
await shot(page, '02-hud-default.png');
// 4. Settings > HUD: accent Rose, size Large, street name on
await page.evaluate(() => { SK.resetPolice(); });
await page.evaluate(() => SK.openMenu(true)); await page.waitForTimeout(400);   // the pause menu (OK on the remote; here directly: the opening scene may be on)
const main = await page.evaluate(() => [...document.querySelectorAll('.gm-item .l')].map(e => e.textContent));
await key(page, 'ArrowDown', main.indexOf('Settings')); await key(page, 'Enter');
const sets = await page.evaluate(() => [...document.querySelectorAll('.gm-item .l')].map(e => e.textContent));
await key(page, 'ArrowDown', sets.indexOf('HUD & map')); await key(page, 'Enter'); await page.waitForTimeout(400);
st = await page.evaluate(() => document.querySelector('.gm-title').textContent);
check('Settings > HUD opens', st === 'HUD & map', st);
await shot(page, '03-settings-hud.png');
await key(page, 'ArrowDown'); await key(page, 'ArrowRight');                 // Size: Large
await key(page, 'ArrowDown'); await key(page, 'ArrowRight', 5);              // Accent: Rose
await key(page, 'ArrowDown', 2); await key(page, 'ArrowRight');              // Street name: on (0.48.0: ◀ ▶ change a choice, OK opens its list)
await page.waitForTimeout(500);
st = await page.evaluate(() => ({ acc: getComputedStyle(document.documentElement).getPropertyValue('--acc').trim(), hs: getComputedStyle(document.documentElement).getPropertyValue('--hs').trim(), saved: JSON.parse(localStorage.length ? JSON.stringify(MyPC.load('hud', null)) : 'null') }));
check('accent + size applied, saved', st.acc === '255, 95, 174' && st.hs === '1.12' && st.saved && st.saved.street === true && st.saved.acc === 5, JSON.stringify(st));
await shot(page, '04-settings-hud-rose.png');
await key(page, 'Escape'); await key(page, 'Escape'); await key(page, 'Escape'); await page.waitForTimeout(1500);
await page.evaluate(() => SK.saveGame());
await page.evaluate(() => { SK.setWanted(3); }); await page.waitForTimeout(2000);
st = await page.evaluate(() => getComputedStyle(document.querySelector('.ply-where')).display);
check('street name now shown', st !== 'none');
await shot(page, '05-hud-rose-large.png');
// 5. the drive HUD (speed) with the accent
await page.evaluate(() => { SK.resetPolice(); const p = SK.player; SK.drv(p.x, p.z, SK.streetHeading(p.x, p.z)); });
await page.waitForTimeout(2500);
await shot(page, '06-hud-car.png');
check('no page errors (1)', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
await page.close();
// 6. again with the save: Continue first; Arabic
page = await open('dev&title&gfx=2&res=5&tod=2&weather=clear&nosound');
st = await page.evaluate(() => [...document.querySelectorAll('.gm.title .gm-item .l')].map(e => e.textContent));
check('Continue with a save', st[0] === 'Continue' && st.length === 4, st.join(' / '));
await shot(page, '07-title-continue-night.png');
await key(page, 'Enter'); await page.waitForTimeout(2000);
st = await page.evaluate(() => ({ open: SK.menuState.open, acc: getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() }));
check('Continue plays, accent kept', !st.open && st.acc === '255, 95, 174', JSON.stringify(st));
check('no page errors (2)', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
await page.close();
const actx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'ar' });
page = await open('dev&title&gfx=2&res=5&tod=0&weather=clear&nosound&lang=ar', actx);
await shot(page, '08-title-ar.png');
check('no page errors (ar)', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log((fails ? fails + ' failed' : 'all passed') + '  (' + Math.round((Date.now() - T0) / 1000) + ' s)');
process.exit(fails ? 1 : 0);
