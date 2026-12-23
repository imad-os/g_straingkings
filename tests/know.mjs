// (step 9 of docs/XBOX_TV_PLAN.md) Developer tools > Do I know this place? (src/ui/know.js) with the TV remote's keys only: no name on the screen, the question, the name after the answer,
// the score at the end, and he is back where he was.   SDK=/path/to/mypc-sdk.js node tests/know.mjs <out folder>
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots'), SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => { const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = process.env.GAMEJS && u === '/dist/game.js' ? process.env.GAMEJS : process.env.CITY && u.startsWith('/assets/city/') ? path.join(process.env.CITY, u.slice(13)) : path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' })).newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
let fails = 0; const check = (n, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (info ? '  ' + info : '')); if (!ok) fails++; };
await page.goto(`http://localhost:${server.address().port}/index.html?dev&nostory&fresh&gfx=0&res=960&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on && !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 });
const at = () => page.evaluate(() => [window.SK.player.x, window.SK.player.z]), key = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(160); };
const ready = async () => { await page.waitForTimeout(300); await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 100, timeout: 60000 }); await page.waitForTimeout(200); };
const box = () => page.evaluate(() => { const q = document.getElementById('knowq'), t = document.getElementById('knowt'), s = (e) => !!e && getComputedStyle(e).display !== 'none'; return { on: s(q), title: q ? q.querySelector('b').textContent : '', text: q ? q.querySelector('span').textContent : '', focus: q && q.querySelector('i.f') ? q.querySelector('i.f').textContent : '', tip: s(t) ? t.textContent : '', hud: getComputedStyle(document.getElementById('hud')).opacity === '0' ? 'hidden' : 'visible', seen: q && q.querySelector('i.f') ? getComputedStyle(q.querySelector('i.f')).backgroundColor : '' }; });
const home = await at(); await page.evaluate(() => { window.SK.KNOW.n = 4; window.SK.startKnow(); }); await ready();
let b = await box(); check('the first place: a tip, no question yet, the HUD off the screen', !b.on && /1 of 4/.test(b.tip) && b.hud === 'hidden', JSON.stringify(b)); await page.screenshot({ path: path.join(OUT, 'place.png') });
const first = await at(); check('he stands somewhere else', Math.hypot(first[0] - home[0], first[1] - home[1]) > 50, first.map(Math.round).join(','));
await page.keyboard.down('ArrowUp'); await page.waitForTimeout(1500); await page.keyboard.up('ArrowUp'); const moved = await at(); check('he can walk about', Math.hypot(moved[0] - first[0], moved[1] - first[1]) > 1.5, moved.map(Math.round).join(','));
await key('Enter'); b = await box(); check('OK asks, the choice stands out', b.on && /Where are you/.test(b.title) && /Yes/.test(b.focus) && /^rgb\(/.test(b.seen), JSON.stringify(b)); await page.screenshot({ path: path.join(OUT, 'question.png') });
await key('Enter'); b = await box(); check('yes: the name, then: was that it?', b.on && b.title.length > 2 && !/Where are you/.test(b.title), JSON.stringify(b)); await page.screenshot({ path: path.join(OUT, 'name.png') });
await key('Enter'); await ready(); b = await box(); check('the next place', !b.on && /2 of 4/.test(b.tip), b.tip);
await key('Enter'); await key('ArrowDown'); b = await box(); check('the arrows move the choice', /No idea/.test(b.focus), b.focus); await key('Enter'); b = await box(); check('no: this is where you are', b.on && b.title.length > 2, JSON.stringify(b)); await key('Enter'); await ready();
b = await box(); check('the third place', /3 of 4/.test(b.tip), b.tip); await key('Enter'); await key('Enter'); await key('ArrowDown'); await key('Enter'); await ready(); b = await box(); check('the fourth place', /4 of 4/.test(b.tip), b.tip);
await key('Enter'); await key('Enter'); await key('Enter'); b = await box(); check('the score and the places he did not know', b.on && /2 of 4/.test(b.title) && b.text.length > 10, JSON.stringify(b)); await page.screenshot({ path: path.join(OUT, 'score.png') });
await key('Enter'); await ready(); const back = await at(); b = await box(); check('back where he was, the HUD there again', Math.hypot(back[0] - home[0], back[1] - home[1]) < 3 && !b.on && !b.tip && b.hud === 'visible', back.map(Math.round).join(',') + ' ' + home.map(Math.round).join(','));
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed'); await browser.close(); server.close(); process.exit(fails ? 1 : 0);
