// Settings > Audio (0.8.0, owner: "an audio settings menu: a volume for each type"): the menu reaches it with the remote's
// keys, Right / Left change a level (its bar, its value, the sample heard), it is saved for the profile (MyPC.save('audio')) and
// read back, the defaults come back; in English and Arabic. Screenshots. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/audio.mjs <out folder>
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(26) + ' ' + (info || '')); if (!ok) fails++; }

// a fake Xbox-style pad (standard mapping) the page can move: window.__pad.axes / buttons
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;

async function open(locale, q) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.errors = [];
    page.on('pageerror', e => page.errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2500);
    return { page, ctx };
}
const axes = (page, a) => page.evaluate((a) => { window.__pad.axes = a; window.__pad.timestamp++; }, a);
const press = async (page, i, ms) => { await page.evaluate((i) => window.__press(i, true), i); await page.waitForTimeout(ms || 150); await page.evaluate((i) => window.__press(i, false), i); await page.waitForTimeout(200); };
const key = async (page, k, n) => { for (let i = 0; i < (n || 1); i++) { await page.keyboard.press(k); await page.waitForTimeout(120); } };
// the menu: focus the row whose text matches, then OK
async function choose(page, re) {
    for (let i = 0; i < 30; i++) {
        const t = await page.evaluate(() => { const f = document.querySelector('.gm-list .f'); return f ? f.textContent : ''; });
        if (re.test(t)) { await key(page, 'Enter'); await page.waitForTimeout(400); return true; }
        await key(page, 'ArrowDown');
    }
    return false;
}
for (const [lang, tag] of [['en-GB', 'en'], ['ar', 'ar']]) {
    const { page, ctx } = await open(lang, 'dev&fresh&story=1&gfx=2&res=5&tod=1');
    await page.mouse.click(640, 360).catch(() => {});
    await press(page, 9, 120);
    if (!(await page.evaluate(() => window.SK.menuState.open))) await page.evaluate(() => window.SK.openMenu(true));
    await page.waitForFunction(() => window.SK.menuState.open, null, { polling: 200, timeout: 10000 }).catch(() => {});
    await choose(page, /Settings|الإعدادات/);
    await choose(page, /^Audio|^الصوت/);
    const rows = await page.evaluate(() => [...document.querySelectorAll('.gm-list .gm-item .l')].map(e => e.textContent));   // (0.48.0: 8 levels, the radio's two, Reset audio)
    check(tag + ': audio rows', rows.length >= 9, rows.join(' | '));
    await key(page, 'ArrowDown');                                         // Effects
    await key(page, tag === 'ar' ? 'ArrowLeft' : 'ArrowRight');           // (Arabic: the bar runs right to left)
    await key(page, 'ArrowDown', 2);                                      // Ambience
    await key(page, tag === 'ar' ? 'ArrowRight' : 'ArrowLeft', 9);
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, 'audio-' + tag + '.png') });
    const m = await page.evaluate(() => Object.assign({}, window.SK.mixNow()));
    const saved = await page.evaluate(() => MyPC.load('audio', null));
    const shown = await page.evaluate(() => [...document.querySelectorAll('.gm-list .gm-item .v')].map(e => e.textContent));
    check(tag + ': levels', m.fx === 9 && m.amb === 0 && saved && saved.fx === 9 && saved.amb === 0, JSON.stringify(m) + ' saved ' + JSON.stringify(saved) + ' shown ' + shown.join(' | '));
    check(tag + ': sound running', await page.evaluate(() => !!window.SK.snd.ctx && window.SK.snd.master.gain.value > 0));
    for (let i = 0; i < 12 && !/Reset|إعادة/.test(await page.evaluate(() => document.querySelector('.gm-list .f').textContent)); i++) await key(page, 'ArrowDown');
    await key(page, 'Enter'); await key(page, 'Enter'); await page.waitForTimeout(400);    // back to the defaults (0.48.0: a reset asks for a second OK)
    const m2 = await page.evaluate(() => Object.assign({}, window.SK.mixNow()));
    check(tag + ': defaults', Object.values(m2).every(v => v === 8), JSON.stringify(m2));
    check(tag + ': page errors', !page.errors.length, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
}
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
