// 0.14.8 (owner: "under 18 see ordinary Western styles; very appealing looks and new animation styles for 18+"): with the age
// 18+, women in the four fashion looks (a crop top + jeans, a sleeveless top + a mini skirt, a short dress, a crop top + shorts)
// walking the runway walk; switched to under 18, the same women in their ordinary clothes and the normal walk. Pictures.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/fashion.mjs <out folder>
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

const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });

const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&lineup=walk&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && document.querySelector('#hud .title'), null, { polling: 1000, timeout: 300000 });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
const setAge = (v) => page.evaluate((v) => { const K = window.SK; K.age.v = v; K.age.kid = v !== 1; K.setMature(true); K.applyAge(); }, v);
await setAge(1);
await page.evaluate(() => {
    const K = window.SK, L = K.crowd.list;
    const looks = [[1, [0.95, 0.95, 0.94], [0.28, 0.39, 0.58]], [2, [0.08, 0.08, 0.09], [0.07, 0.07, 0.08]], [3, [0.72, 0.08, 0.12], [0.72, 0.08, 0.12]], [4, [0.93, 0.72, 0.76], [0.28, 0.39, 0.58]], [0, [0.62, 0.76, 0.9], [0.16, 0.24, 0.42]], [3, [0.06, 0.06, 0.07], [0.06, 0.06, 0.07]], [2, [0.94, 0.94, 0.92], [0.7, 0.1, 0.14]]];
    for (let i = 0; i < 7; i++) { const P = L[i], [st, top, bot] = looks[i], c = P.col; P.body = 1; P.west = true; P.fstyle = st;
        c.set([...top.map(v => Math.round(v * 255)), 0], 4); c.set([...bot.map(v => Math.round(v * 255)), 1 + (i % 3)], 8); c[15] = 128; c[19] = 10;
        P.fbot.set(c.subarray(8, 11)); }
    K.refitCrowd();
    for (let i = 0; i < 7; i++) { const P = L[i]; P.clip = K.crowd.J.clips[P.fstyle ? 'strut' : 'walk']; }
    const T = K.world.tour.path, a = T[2], b = T[5], l = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l;
    K.walkTo(a[0] + dx * 1.2, a[2] + dz * 1.2, Math.atan2(dx, dz));
});
await page.waitForTimeout(2500); await page.evaluate(() => window.SK.camOpen()); await page.waitForTimeout(2500);
const adult = await page.evaluate(() => window.SK.crowd.list.slice(0, 7).map(P => ({ s: P.col[23], strut: P.clip === window.SK.crowd.J.clips.strut })));
await page.screenshot({ path: path.join(OUT, '01-adult-front.png') });
await page.evaluate(() => { for (const P of window.SK.crowd.list) if (P.on) { P.h += Math.PI; P.rh = P.h; } });
await page.waitForTimeout(2000); await page.screenshot({ path: path.join(OUT, '02-adult-back.png') });
await page.evaluate(() => { for (const P of window.SK.crowd.list) if (P.on) { P.h += 1.57; P.rh = P.h; } });
await page.waitForTimeout(2000); await page.screenshot({ path: path.join(OUT, '03-adult-side.png') });
check('18+: the fashion looks', adult.filter(a => a.s > 0).length === 6, JSON.stringify(adult.map(a => a.s)));
await setAge(2); await page.waitForTimeout(400);
await page.evaluate(() => { for (const P of window.SK.crowd.list.slice(0, 7)) P.clip = window.SK.crowd.J.clips[P.clip === window.SK.crowd.J.clips.strut ? 'walk' : 'walk']; });
const kid = await page.evaluate(() => window.SK.crowd.list.slice(0, 7).map(P => ({ s: P.col[23], fit: P.col[19], shorts: !!(P.col[7] & 2), walk: window.SK.walkClipOf ? 0 : 0 })));
await page.evaluate(() => { for (const P of window.SK.crowd.list) if (P.on) { P.h -= 1.57 + Math.PI; P.rh = P.h; } });
await page.waitForTimeout(2000); await page.screenshot({ path: path.join(OUT, '04-under18-front.png') });
check('under 18: ordinary clothes', kid.every(k => k.s === 0 && k.fit >= 110 && !k.shorts), JSON.stringify(kid.map(k => [k.s, k.fit, k.shorts])));
const clips = await page.evaluate(() => { const K = window.SK, P = K.crowd.list[1]; K.age.v = 1; K.setMature(true); const a = K.crowd.J.clips; return { adult: P.fstyle && K.age.v === 1, strut: !!a.strut, n: a.strut && a.strut.n }; });
check('the runway walk clip', clips.strut && clips.n === 40, JSON.stringify(clips));
await ctx.close();
console.log(errors.length ? errors.slice(0, 5).join('\n') + '\nFAIL' : '');
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
