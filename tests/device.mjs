// 0.72.0: (1) on a TV automatic resolution starts at 960x540 and never climbs past 1024x576, from the very start; (2) the graphics
// settings are kept apart per kind of device (the TV's, the PC's, the Xbox's, the phone's), the old single save stays the TV's;
// (3) a lost graphics chip says so, in the player's language, walked with the remote / a controller, saves, and starts again one step
// lighter or with the same graphics. Screenshots. Must print "all passed".
//   PWCHROME=... SDK=/path/to/mypc-sdk.js node tests/device.mjs <out folder>
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { kindOf, gfxKey } from '../src/device.js';
import { PACE, pace } from '../src/engine/pace.js';
import { TUNE, tuneStart, tuneFrame } from '../src/engine/gputune.js';
import { defaults, derive, lighter, clean, RES } from '../src/settings.js';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(40) + ' ' + (info === undefined ? '' : info)); if (!ok) fails++; }

// ---------------------------------------------------------------- the rules alone
const UA = {
    tv: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 9.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/9.0 TV Safari/537.36',
    xbox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edge/44.18363.8131',
    phone: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
    pc: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
};
check('kinds of device', Object.keys(UA).every(k => kindOf(UA[k]) === k) && kindOf(UA.pc, 'xbox') === 'xbox', Object.keys(UA).map(k => k + '=' + kindOf(UA[k])).join(' '));
{   // (0.87.1) whole steps a frame: what is drawn (in steps) after each frame, as main.js runs it
    const S = 1000 / 60, play = (list, ok, acc0) => { PACE.snap = false; PACE.even = PACE.err = 0; let acc = acc0 || 0, k = 0, was = null, worst = 0, real = 0; const gaps = [];
        for (const d of list) { acc = pace(d, acc, S, ok, 4, d); if (acc > 4 * S) acc = 4 * S; while (acc >= S - (PACE.snap ? 1e-6 : 0)) { k++; acc -= S; } if (PACE.snap && acc < 1e-3) acc = 0;
            const a = acc / S, at = a > 0 ? k - 1 + a : k; if (was !== null) { const e = Math.abs(at - was - d / S); worst = Math.max(worst, e); gaps.push(e); } was = at; real += d / S; }
        return { behind: +((acc > 0 ? 1 - acc / S : 0)).toFixed(2), worst: +worst.toFixed(2), drift: +(k - real).toFixed(1), snap: PACE.snap }; };
    const j = (n, f) => Array.from({ length: n }, (_, i) => f(i)), wob = (i) => S + Math.sin(i * 7.3) * 1.2;
    const start = play(j(120, wob), true, S * 0.4), late = play(j(300, i => i % 40 === 39 ? S * 2 : i % 40 === 20 ? 28 : i % 40 === 21 ? 2 * S - 28 : wob(i)), true, S * 0.7), triple = play(j(200, i => i % 50 === 9 ? S * 3 : S), true, 3);
    check('60 Hz: the newest step is drawn, no jump', start.snap && start.behind === 0 && start.worst < 0.16 && triple.snap && triple.worst < 0.16 && Math.abs(triple.drift) < 1.2, JSON.stringify({ start, triple }));
    check('late frames: never more than half a step off', late.behind === 0 && late.worst <= 0.55 && Math.abs(late.drift) < 1.5, JSON.stringify(late));
    const h120 = play(j(400, () => S / 2), true, 3), h144 = play(j(400, () => 1000 / 144), true, 3), tv = play(j(200, wob), false, 5), h75 = play(j(300, () => 1000 / 75), true, 3);
    check('other screens and the TV: as before', !h120.snap && !h144.snap && !h75.snap && !tv.snap && Math.max(h144.worst, h120.worst, h75.worst, tv.worst) < 0.02 && tv.behind > 0.5, JSON.stringify({ h120, h144, h75, tv }));
}
{   // (0.87.1) frames waiting on the chip: a made-up chip that shows `can(limit)` frames a second of 60
    const run = (least, can, s) => { tuneStart(least); let q = 0, hi = 0, t = 1; for (let i = 0; i < s * 60; i++) { t += 1000 / 60; q += can(TUNE.limit) / 60; const go = q >= 1; if (go) q -= 1; tuneFrame(t, !go); hi = Math.max(hi, TUNE.limit); } return [TUNE.limit, hi]; };
    const fast = run(3, () => 60, 30), slow = run(3, () => 34, 60), lateChip = run(3, (l) => Math.min(60, 15 * l), 60), tv = run(0, () => 30, 30);
    check('frames waiting: few as long as it costs none', fast[1] === 3 && slow[1] === 4 && slow[0] === 3 && lateChip[0] === 4 && tv[1] === 6, JSON.stringify({ fast, slow, lateChip, tv }));
}
check('one save each, the old one the TV\'s', gfxKey('tv') === 'gfx' && new Set(['tv', 'xbox', 'phone', 'pc'].map(gfxKey)).size === 4);
{
    let ok = true; for (const tier of ['low', 'mid']) for (const fps of [30, 60]) for (const p of [0, 1, 2]) { const S = clean({ fps }, tier); S.build = p + 1; S.shadows = p; const G = derive(S, {}, tier); if (G.rTop < 4 || G.r0 < 5) ok = false; }
    const G = derive(defaults('high'), {}, 'high');
    check('TV: 960x540 .. 1024x576; strong: free', ok && G.rTop === 0 && G.r0 === 0);
    const S = defaults('high'), seen = []; let n = 0; while (lighter(S) && n++ < 20) seen.push('p' + S.preset + ' f' + S.fps + ' r' + S.res);
    check('lighter: Ultra to the smallest, then stops', seen[0] === 'p1 f60 r0' && seen[1] === 'p0 f60 r0' && seen[2] === 'p0 f30 r0' && S.res === RES[RES.length - 1][0] && n === seen.length, seen.join(' > '));
}

// ---------------------------------------------------------------- in the browser
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
if (process.env.PART === 'rules') { console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0); }
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const store = (page) => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) o[localStorage.key(i)] = localStorage.getItem(localStorage.key(i)); return JSON.stringify(o); });
async function open(kind, tier, locale, q, seed) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale, userAgent: UA[kind] });
    const page = await ctx.newPage(); page.errors = [];
    page.on('pageerror', e => page.errors.push(e.message));
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    await page.addInitScript(({ tier, seed }) => {              // My PC's word on the device's speed (standalone the SDK always says 'high')
        let M; Object.defineProperty(window, 'MyPC', { configurable: true, get: () => M, set: v => { M = v; const i0 = v.init; if (i0) v.init = function (o) { const f = o.onInit; o.onInit = function (inf) { inf.quality = { tier }; if (seed && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const k in seed) v.save(k, seed[k]); } return f.call(this, inf); }; return i0.call(v, o); }; } });
    }, { tier, seed });
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await ready(page);
    return { page, ctx };
}
const ready = async (page) => {
    await page.waitForFunction(() => window.SK && window.SK.player.on && !window.SK.LOAD.on, null, { polling: 500, timeout: 180000 });
    await page.waitForTimeout(600);
};
const size = (page) => page.evaluate(() => [document.getElementById('c').width, window.SK.G.r0, window.SK.G.rTop, window.SK.S.preset]);
const lose = (page) => page.evaluate(() => document.getElementById('c').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
const lost = (page) => page.evaluate(() => { const e = document.getElementById('lost'); return e ? { t: e.querySelector('b').textContent, b: [...e.querySelectorAll('i')].map(i => i.textContent), f: [...e.querySelectorAll('i')].findIndex(i => i.classList.contains('f')), raf: true } : null; });
const heavy = { fps: 60, shadows: 2, surface: 1, build: 3, view: 3, people: 4, cars: 3, carq: 2, res: 0, numbers: 1 };

const job1 = async () => {
    // the TV: its own old save, and the size from the first picture on
    const { page, ctx } = await open('tv', 'mid', 'fr-FR', 'dev&fresh&nostory&nosound', { gfx: { fps: 30, shadows: 0, surface: 1, build: 2, view: 2, people: 3, cars: 2, carq: 0, res: 0, numbers: 1 }, gfx_pc: heavy });
    const z = await size(page), S = await page.evaluate(() => window.SK.S.shadows);
    check('TV starts at 960x540 or below', z[0] <= 960 && z[1] === 5 && z[2] === 4, z.join(' '));
    check('TV reads its own settings', S === 0, 'shadows ' + S);
    await lose(page); await page.waitForTimeout(700);
    let l = await lost(page);
    check('TV: says so, in French', l && /arrêté/.test(l.t) && l.b.length === 2 && l.f === 0, JSON.stringify(l));
    await page.screenshot({ path: path.join(OUT, 'lost-tv-fr.png') });
    // the remote: down, up, down, OK = the same graphics; the game starts again
    for (const k of ['ArrowDown', 'ArrowUp', 'ArrowDown']) { await page.keyboard.press(k); await page.waitForTimeout(120); }
    l = await lost(page); check('TV: the remote walks the buttons', l && l.f === 1, l && l.f);
    await Promise.all([page.waitForNavigation({ timeout: 60000 }), page.keyboard.press('Enter')]);
    await ready(page);
    check('TV: started again, same graphics', (await page.evaluate(() => window.SK.S.preset + ' ' + window.SK.S.shadows)) === '4 0' && !(await lost(page)));
    check('TV: page errors', !page.errors.length, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
};
const job2 = async () => {
    // the Xbox: its own first settings, not the TV's; lost, lighter chosen (the first button): Ultra -> Detailed, kept for the Xbox only
    const { page, ctx } = await open('xbox', 'high', 'ar', 'dev&fresh&nostory&nosound', { gfx: { fps: 30, shadows: 0, surface: 0, build: 0, view: 0, people: 1, cars: 0, carq: 0, res: 768, numbers: 1 } });
    const p0 = await page.evaluate(() => window.SK.S.preset + ' ' + window.SK.S.res);
    check('Xbox: not the TV\'s settings', p0 !== '0 768', p0);
    await lose(page); await page.waitForTimeout(700);
    const l = await lost(page);
    check('Xbox: says so, in Arabic', l && /توقفت/.test(l.t) && l.f === 0, JSON.stringify(l));
    await page.screenshot({ path: path.join(OUT, 'lost-xbox-ar.png') });
    await Promise.all([page.waitForNavigation({ timeout: 60000 }), page.keyboard.press('Enter')]);
    await ready(page);
    const s = await page.evaluate(() => ({ p: window.SK.S.preset, tv: window.MyPC.load('gfx', null), me: window.MyPC.load('gfx_xbox', null) }));
    check('Xbox: one step lighter, saved apart', s.p === 0 && s.tv && s.tv.res === 768 && s.me && s.me.build === 0 && s.me.res === 1280 && s.me.a60 === 0, 'preset ' + s.p + ', saved ' + JSON.stringify(s.me));
    check('Xbox: page errors', !page.errors.length, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
};
await Promise.all([job1(), job2()]);
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
