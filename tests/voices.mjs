// 0.16.36 (owner: "recordings: generate them, multiple versions"): the police radio's voices, the GPS voice, the helicopter's
// sound, in English and Arabic. Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/voices.mjs <out folder>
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
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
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
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear${q || ''}`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}

for (const loc of ['en-US', 'ar']) {
    const { page, ctx } = await open(loc, '', false);
    const L = await page.waitForFunction(() => window.SK.voice.idx && window.SK.snd.ctx && window.SK.voice.lang, null, { polling: 500, timeout: 60000 }).then(h => h.jsonValue()).catch(() => '');
    check(loc + ': the voices listed', !!L, 'lang ' + L);
    await page.evaluate(() => { const K = window.SK; K.snd.ctx.resume(); K.snd.log = []; K.player.hp = 9999; K.setWanted(2); });
    const radio = await page.waitForFunction(() => window.SK.snd.log.indexOf('voice:radio') >= 0, null, { polling: 300, timeout: 20000 }).then(() => true).catch(() => false);
    check(loc + ': a dispatch line on the radio', radio, JSON.stringify(await page.evaluate(() => Object.keys(window.SK.voice.buf))));
    // two calls of the same line: never the same take twice running
    const takes = await page.evaluate(async () => { const V = window.SK.voice, out = []; for (let i = 0; i < 6; i++) { window.SK.radioLine('backup', 1e4 + i * 10); out.push(V.last.backup); } return out; });
    let rep = 0; for (let i = 1; i < takes.length; i++) if (takes[i] === takes[i - 1]) rep++;
    check(loc + ': takes vary', rep === 0, takes.join(','));
    await page.evaluate(() => { const K = window.SK; K.setWanted(4); });
    const hl = await page.waitForFunction(() => { const K = window.SK, n = Object.keys(K.snd.loop).find(k => k.startsWith('heli_')); return n && K.heli.on && K.snd.loop[n].gain.value > 0.05 ? n : ''; }, null, { polling: 500, timeout: 150000 }).then(h => h.jsonValue()).catch(() => '');
    check(loc + ': the helicopter heard', !!hl, hl);
    await page.evaluate(() => { const K = window.SK; K.resetPolice(); K.snd.log = []; const p = K.player; K.navSet('pin', 'x', 'test', p.x + 400, p.z + 300); });
    const gps = await page.waitForFunction(() => window.SK.snd.log.indexOf('voice:gps') >= 0, null, { polling: 300, timeout: 20000 }).then(() => true).catch(() => false);
    check(loc + ': the GPS speaks', gps, JSON.stringify(await page.evaluate(() => Object.keys(window.SK.voice.buf).filter(k => k.startsWith('gps')))));
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
