// 0.17.6 (owner's TV draws cars as a plain shape up close; the phone fine): the cars' diagnostics in bug reports and Developer
// tools > Car level (Auto / Near / Middle / Far). A hatch parked in front of him at each level, the report's `cars` block. "all passed".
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
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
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

const press = async (page, i, ms) => { await page.evaluate((i) => window.__press(i, true), i); await page.waitForTimeout(ms || 150); await page.evaluate((i) => window.__press(i, false), i); await page.waitForTimeout(200); };
const shot = (page, f) => page.screenshot({ path: path.join(OUT, f), timeout: 120000 }).catch(e => console.log('     (no picture ' + f + ': ' + e.message.split('\n')[0] + ')'));
const axes = (page, a) => page.evaluate((a) => { window.__pad.axes = a; window.__pad.timestamp++; }, a);
async function open(q) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-GB' });
    const page = await ctx.newPage();
    await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForTimeout(2500);
    return { page, ctx };
}

const T0 = Date.now();
const { page, ctx } = await open('dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound');
await page.waitForFunction(() => !window.SK.LOAD || !window.SK.LOAD.on, null, { polling: 1000, timeout: 120000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK, i = K.SPAWN.findIndex(v => v[0] === 'hatch' || v === 'hatch'); K.spawnVehicle(i < 0 ? 0 : i); });
await page.waitForTimeout(2000);

const seen = [];
for (let f = 0; f < 4; f++) {
    await page.evaluate((f) => { window.SK.CARDIAG.force = f; }, f);
    await page.waitForTimeout(1500);
    const near = await page.evaluate(() => window.SK.CARDIAG.nl + ' k' + window.SK.CARDIAG.nk + ' ' + Math.round(window.SK.CARDIAG.nd) + 'm');
    seen.push(near); await shot(page, 'level-' + f + '.png');
}
check('levels forced', seen[1].startsWith('0') && seen[2].startsWith('1') && seen[3].startsWith('2'), seen.join(' | '));
const D = await page.evaluate(() => window.SK.carDiag());
console.log(JSON.stringify(D).slice(0, 900));
check('diagnostics', D.levels.length >= 10 && D.maxIdx > 0 && D.err === 0, 'err ' + D.err + ' qerr ' + D.qerr);
// (0.17.9) the self-test: each view read back from a small picture; the views on screen
const S = D.self || {};
console.log(JSON.stringify(S));
const ok = S.fbo === 1 && S.v0 && S.v0[3] > 50 && S.v4 && S.v4[0] > 150 && S.v4[1] < 60 && S.v2 && S.v8 && S.v8[0] === 0;
check('self-test', ok, 'paint ' + (S.v4 || []).join(',') + ' nan ' + (S.v8 || []).join(','));
for (const v of [1, 2, 3, 4]) { await page.evaluate((v) => { window.SK.CARDIAG.view = v; window.SK.CARDIAG.force = 1; }, v); await page.waitForTimeout(1500); await shot(page, 'view-' + v + '.png'); }
await page.evaluate(() => { window.SK.CARDIAG.view = 0; });
// the menu row
await page.evaluate(() => window.SK.openMenu(true)); await page.waitForTimeout(500);
check('no page errors', !page.errors.length, page.errors.slice(0, 2).join(' | '));
await ctx.close(); await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed ' + Math.round((Date.now() - T0) / 1000) + ' s'); process.exit(fails ? 1 : 0);
