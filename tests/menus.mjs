// 0.48.0 (owner 2026-12-11): every menu on one layout, walked with the TV remote's keys only (arrows, OK = Enter, Back = Escape):
// the pause menu, Settings and its six pages (a choice set in the panel, a level, the HUD's theme colour, Game & content, the
// Controls' button grid over the panel), Developer tools (weather from the panel, Teleport's map), a gun dealer's sections, a
// workshop's categories (◀ ▶ browse without buying, an upgrade bought in the panel), the police station's five rows (a role
// worn from the panel, the service record's numbers), the title screen; then Arabic (right to left). Each row shows its value.
// Screenshots of each. Must print "all passed".
//   PWCHROME=... SDK=/path/to/mypc-sdk.js node tests/menus.mjs <out folder>     (ANGLE=d3d11 by default: the PC's graphics chip)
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
const ANGLE = process.env.ANGLE || 'd3d11';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + ANGLE, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }

async function open(locale, q) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.errors = [];
    page.on('pageerror', e => page.errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => window.SK && !window.SK.LOAD.on, null, { polling: 500, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}
const key = async (page, k, n) => { for (let i = 0; i < (n || 1); i++) { await page.keyboard.press(k); await page.waitForTimeout(140); } };
// what the screen shows: the list's rows (name, value), the focused one, the panel (its title, its choices, the current, the cursor)
const view = (page) => page.evaluate(() => {
    const R = [...document.querySelectorAll('.gm-list .gm-item')].map(e => ({ n: (e.querySelector('.l') || {}).textContent || '', v: (e.querySelector('.v') || {}).textContent || '', f: e.classList.contains('f'), held: e.classList.contains('held'), chip: !!e.querySelector('.v .bg') }));
    const O = [...document.querySelectorAll('.gm-right .gm-opts .op')].filter(e => e.offsetParent).map(e => ({ t: e.querySelector('.ot').textContent, v: e.querySelector('small').textContent, cur: e.classList.contains('cur'), f: e.classList.contains('f') }));
    const h = document.querySelector('.gm-right h2'), ti = document.querySelector('.gm-title');
    return { title: ti ? ti.textContent : '', rows: R, focus: R.find(r => r.f) || {}, h: h ? h.textContent : '', opts: O, tiles: document.querySelectorAll('.gm-tiles div').length, pick: !!document.querySelector('.gm-pick.on'), dir: document.documentElement.dir };
});
async function goRow(page, re) {
    for (let i = 0; i < 60; i++) { const v = await view(page); if (re.test(v.focus.n || '')) return true; await key(page, 'ArrowDown'); }
    return false;
}
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 });
const allValued = (v, skip) => v.rows.filter(r => !(skip && skip.test(r.n))).every(r => r.v.trim() || r.chip);

// PART=story or station runs one part only (both at once: half the wait)
const part = (p) => !process.env.PART || process.env.PART === p;
// ---------------------------------------------------------------- English, the crime story
if (part('story')) {
    const { page, ctx } = await open('en-US', 'dev&gfx=0&res=3');
    await page.evaluate(() => { window.SK.game.money = 900000; });
    await key(page, 'Enter'); await page.waitForTimeout(400);
    let v = await view(page);
    check('pause menu opens', v.title === 'Paused' && v.rows.length >= 5, v.rows.map(r => r.n).join(', '));
    check('pause rows show a value line', allValued(v), v.rows.map(r => r.n + '=' + r.v).join(' | '));
    await goRow(page, /^Settings/); v = await view(page);
    check('Settings: its pages in the panel', v.opts.length === 6 && /Graphics/.test(v.opts[0].t) && v.opts[0].v.length > 0, v.opts.map(o => o.t + '=' + o.v).join(' | '));
    await shot(page, 'menus-pause');
    await key(page, 'Enter'); v = await view(page);
    check('Settings: six pages', v.rows.map(r => r.n).join(',') === 'Graphics,Controls,Keyboard and mouse,Audio,HUD & map,Game & content', v.rows.map(r => r.n + '=' + r.v).join(' | '));
    check('Settings: every page has a value', allValued(v));
    // Graphics: the frame rate chosen in the panel
    await key(page, 'Enter'); await goRow(page, /^Frame rate/);
    const fps0 = await page.evaluate(() => window.SK.S.fps);
    await key(page, 'Enter'); v = await view(page);
    check('Graphics: OK moves into the panel', v.focus.held && v.opts.length === 2 && v.opts.some(o => o.cur) && v.opts.some(o => o.f), JSON.stringify(v.opts));
    await key(page, 'ArrowDown'); await shot(page, 'menus-graphics-panel');
    await key(page, 'Enter'); v = await view(page);
    const fps1 = await page.evaluate(() => window.SK.S.fps);
    check('Graphics: OK in the panel sets it', fps1 !== fps0 && !v.focus.held && /FPS/.test(v.focus.v), fps0 + ' -> ' + fps1 + ' ' + v.focus.v);
    await goRow(page, /^Sun shadows/); const sh0 = (await view(page)).focus.v;
    await key(page, 'ArrowRight'); v = await view(page);
    check('Graphics: ◀ ▶ change at once', v.focus.v !== sh0 && v.opts.find(o => o.cur).t === v.focus.v, sh0 + ' -> ' + v.focus.v);
    check('Graphics: every row has a value', allValued(v, /^Reset/));
    await shot(page, 'menus-graphics');
    await key(page, 'Escape'); v = await view(page);
    check('Back lands on Graphics', /^Graphics/.test(v.focus.n), v.focus.n);
    // Audio: a level
    await goRow(page, /^Audio/); await key(page, 'Enter'); v = await view(page);
    const m0 = v.focus.v; await key(page, 'ArrowLeft'); v = await view(page);
    const lvlOn = await page.evaluate(() => document.querySelectorAll('.gm-lvl i.on').length);
    check('Audio: ◀ lowers the master volume', v.focus.v !== m0 && lvlOn === 7, m0 + ' -> ' + v.focus.v + ' bar ' + lvlOn);
    check('Audio: renamed rows', v.rows.some(r => r.n === 'City ambience') && v.rows.some(r => r.n === 'Dispatch voice') && v.rows.some(r => r.n === 'Reset audio'), v.rows.map(r => r.n).join(', '));
    await shot(page, 'menus-audio');
    await key(page, 'ArrowRight'); await key(page, 'Escape');
    // HUD & map: the theme colour from the panel
    await goRow(page, /^HUD/); await key(page, 'Enter'); await goRow(page, /^Theme colour/);
    const acc0 = await page.evaluate(() => window.SK.hudOpt ? window.SK.hudOpt.acc : getComputedStyle(document.documentElement).getPropertyValue('--gold'));
    await key(page, 'Enter'); await key(page, 'ArrowDown'); await shot(page, 'menus-hud-panel');
    await key(page, 'Enter'); v = await view(page);
    const acc1 = await page.evaluate(() => window.SK.hudOpt ? window.SK.hudOpt.acc : getComputedStyle(document.documentElement).getPropertyValue('--gold'));
    check('HUD: theme colour set in the panel', acc1 !== acc0 && v.opts.length === 9, acc0 + ' -> ' + acc1);
    await key(page, 'Enter'); await key(page, 'ArrowUp'); await key(page, 'Enter');   // (back to gold)
    await key(page, 'Escape');
    // Game & content
    await goRow(page, /^Game/); await key(page, 'Enter'); v = await view(page);
    check('Game & content: five rows with values', v.rows.length === 5 && allValued(v), v.rows.map(r => r.n + '=' + r.v).join(' | '));
    const se0 = v.focus.v; await key(page, 'ArrowRight'); v = await view(page);
    check('Game & content: season changes', v.focus.v !== se0, se0 + ' -> ' + v.focus.v);
    await shot(page, 'menus-game');
    await key(page, 'ArrowLeft'); await key(page, 'Escape');
    // Controls: the button grid over the panel
    await goRow(page, /^Controls/); await key(page, 'Enter'); v = await view(page);
    check('Controls: button rows show their button', v.rows.filter(r => r.chip).length >= 10, v.rows.filter(r => r.chip).length + ' chips');
    await key(page, 'Enter'); v = await view(page);
    check('Controls: OK opens the button grid', v.pick);
    await shot(page, 'menus-controls-grid');
    await key(page, 'Escape'); v = await view(page);
    check('Controls: Back closes the grid', !v.pick);
    await goRow(page, /^Crosshair colour/); await shot(page, 'menus-controls');
    await key(page, 'Escape'); await key(page, 'Escape');
    // Developer tools
    await goRow(page, /^Developer/); await key(page, 'Enter'); v = await view(page);
    check('Developer tools: sections and values', v.rows.some(r => r.n === 'Teleport') && v.rows.some(r => r.n === 'Camera mode') && allValued(v, /^Drive the test car|^Get out/), v.rows.map(r => r.n + '=' + r.v).join(' | '));
    await goRow(page, /^Weather/); const w0 = await page.evaluate(() => window.SK.weather.kind);
    await key(page, 'Enter'); await key(page, 'ArrowDown'); await key(page, 'Enter');
    const w1 = await page.evaluate(() => window.SK.weather.kind);
    check('Developer tools: weather from the panel', w1 !== w0, w0 + ' -> ' + w1);
    await goRow(page, /^Teleport/); v = await view(page);
    const mapOn = await page.evaluate(() => { const m = document.querySelector('.gm-right .gm-map'); return !!m && m.style.display !== 'none'; });
    check('Developer tools: Teleport shows the map', mapOn);
    await shot(page, 'menus-dev');
    await key(page, 'Escape'); await key(page, 'Escape');
    check('Back from the pause menu closes it', !(await page.evaluate(() => window.SK.menuState.open)));
    // a gun dealer: sections
    await page.evaluate(() => window.SK.shopMenuOf('hakim')); await page.waitForTimeout(500);
    v = await view(page);
    const secs = await page.evaluate(() => [...document.querySelectorAll('.gm-list .gs-sec')].map(e => e.textContent));
    check('gun dealer: three sections', secs.join(',') === 'Weapons,Ammunition,Protection' && allValued(v), secs.join(',') + ' | ' + v.rows.map(r => r.n + '=' + r.v).join(' | '));
    await shot(page, 'menus-guns');
    await key(page, 'Escape');
    // a workshop, in a car: categories
    await page.evaluate(() => { const K = window.SK, S = K.shopList.find(q => q.id === 'souani'); K.driveIn(S.px, S.pz, S.h || 0, 'c3', null); });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { window.SK.setCondition(60); window.SK.shopMenuOf('souani'); }); await page.waitForTimeout(500);
    v = await view(page);
    check('workshop: categories', v.rows.map(r => r.n).join(',').startsWith('Repair,Paint,Roof & trim colour,Upgrades') && v.rows.length <= 7, v.rows.map(r => r.n + '=' + r.v).join(' | '));
    await shot(page, 'menus-workshop');
    await goRow(page, /^Paint/); const money0 = await page.evaluate(() => window.SK.game.money);
    await key(page, 'ArrowRight'); v = await view(page);
    const money1 = await page.evaluate(() => window.SK.game.money);
    check('workshop: ◀ ▶ browse, nothing bought', v.focus.held && money1 === money0 && v.opts.length === 7, 'money ' + money0 + ' -> ' + money1);
    await shot(page, 'menus-workshop-paint');
    await key(page, 'Escape');
    await goRow(page, /^Upgrades/); await key(page, 'Enter'); v = await view(page);
    check('workshop: upgrades listed in the panel', v.opts.length === 4 && /Engine/.test(v.opts[0].t), v.opts.map(o => o.t + '=' + o.v).join(' | '));
    const up0 = await page.evaluate(() => window.SK.drive.up);
    await key(page, 'Enter'); v = await view(page);
    const up1 = await page.evaluate(() => window.SK.drive.up);
    check('workshop: OK in the panel buys, panel stays', up1 !== up0 && v.focus.held, up0 + ' -> ' + up1);
    await shot(page, 'menus-workshop-ups');
    await key(page, 'Escape'); await key(page, 'Escape');
    // the title screen
    await page.evaluate(() => window.SK.menuGo('title')); await page.waitForTimeout(500);
    v = await view(page);
    check('title: rows with lines', v.rows.length >= 3 && allValued(v), v.rows.map(r => r.n + '=' + r.v).join(' | '));
    await shot(page, 'menus-title');
    await page.evaluate(() => window.SK.openMenu(false));
    check('no page errors (en)', !page.errors.length, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
}
// ---------------------------------------------------------------- the police station (English) and Arabic
if (part('station')) for (const lang of ['en-US', 'ar']) {
    const ar = lang === 'ar', { page, ctx } = await open(lang, 'dev&gfx=0&res=3');
    await page.evaluate(() => { const K = window.SK; K.switchCareer('badge'); });
    await page.waitForTimeout(2500);
    await page.evaluate(() => { const K = window.SK; K.career.xp = 1700; K.career.rank = 2; K.stationMenu(); }); await page.waitForTimeout(600);
    let v = await view(page);
    check(lang + ' station: five rows', v.rows.length === 5 && allValued(v), v.rows.map(r => r.n + '=' + r.v).join(' | '));
    await shot(page, 'menus-station-' + lang);
    await key(page, 'ArrowDown'); await key(page, 'Enter'); v = await view(page);
    check(lang + ' station: roles in the panel', v.opts.length === 9 && v.focus.held, v.opts.map(o => o.t + (o.cur ? '✓' : '') + '=' + o.v).join(' | '));
    await key(page, 'ArrowDown', 2); await shot(page, 'menus-station-role-' + lang);
    await key(page, 'Enter'); const uni = await page.evaluate(() => window.SK.career.uni);
    check(lang + ' station: a role worn from the panel', uni === 2, 'unit ' + uni);
    await key(page, 'Escape'); await goRow(page, ar ? /سجل|الخدمة/ : /^Service record/); v = await view(page);
    check(lang + ' station: service record numbers', v.tiles === 6, v.tiles + ' tiles');
    await shot(page, 'menus-station-record-' + lang);
    await key(page, 'Escape');
    if (ar) {
        await key(page, 'Enter'); v = await view(page);
        check('ar: right to left', v.dir === 'rtl' && allValued(v), v.rows.map(r => r.n + '=' + r.v).join(' | '));
        await shot(page, 'menus-pause-ar');
        await goRow(page, /الإعدادات/); await key(page, 'Enter'); await key(page, 'Enter'); await key(page, 'ArrowDown', 2); await key(page, 'Enter');
        await shot(page, 'menus-graphics-panel-ar');
        await key(page, 'Escape'); await key(page, 'Escape'); await key(page, 'Escape'); await key(page, 'Escape');
    }
    check('no page errors (' + lang + ')', !page.errors.length, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
}
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
