// 0.16.2 (owner: "sprinting and turning, sometimes it is not smooth, like shaking"): he sprints round a curve (a fake controller:
// the stick ahead and to the right, L3 clicked), then slows to a jog: while the run and jog clips are blended both are at the
// same point of the step (before, the run was 13 % of a step off the jog: the legs wobbled). Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/smooth.mjs <out folder>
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
    window.__pad = pad; window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=3&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.player.hp = 9999; K.talk.first = 1e9; K.crowd.density = 0; K.F && K.F.debugLevel && K.F.debugLevel(20); });
await page.waitForTimeout(2000);
await page.evaluate(() => { window.__pad.axes[0] = 0.45; window.__pad.axes[1] = -1; window.__pad.timestamp++; });
await page.waitForTimeout(600);
await page.evaluate(() => window.__press(10, true)); await page.waitForTimeout(200); await page.evaluate(() => window.__press(10, false));
await page.waitForTimeout(1500);
// while he slows from the sprint to a jog (L3 again) the run and jog clips are blended: both must be at the same point of the
// step (their left-foot plants lined up: people.json foot), sampled every 100 ms
const S = [];
for (let k = 0; k < 4; k++) {                                         // sprint, then slow down: the world held mid-blend, read, go on
    await page.evaluate(() => { window.__press(10, true); }); await page.waitForTimeout(250); await page.evaluate(() => window.__press(10, false));
    await page.waitForFunction(() => window.SK.player.speed > 6, null, { polling: 200, timeout: 15000 }).catch(() => {});
    await page.evaluate(() => { const P = window.SK.player.P; window.SK.stopWhen(() => P.clip2 && P.clip2 === window.SK.crowd.J.clips.run && P.w2 > 0.1 && P.w2 < 0.9 && window.SK.player.speed < 6.4); });
    await page.evaluate(() => { window.__press(10, true); }); await page.waitForTimeout(250); await page.evaluate(() => window.__press(10, false));
    await page.waitForFunction(() => window.SK.isHeld(), null, { polling: 100, timeout: 15000 }).catch(() => {});
    S.push(await page.evaluate(() => { const P = window.SK.player.P, c = P.clip, d = P.clip2; if (!window.SK.isHeld() || !c.foot || !d.foot) return null;
        const a = P.frame / c.n - c.foot[P.body], b = P.frame2 / d.n - d.foot[P.body]; let e = Math.abs(a - b) % 1; if (e > 0.5) e = 1 - e; return [Math.round(P.w2 * 100) / 100, Math.round(e * 1000) / 1000]; }));
    if (k === 1) await page.screenshot({ path: path.join(OUT, '01-mid-blend.png') });
    await page.evaluate(() => { window.SK.stopWhen(null); window.SK.hold(false); });
    await page.waitForTimeout(600);
}
const blends = S.filter(Boolean), worst = Math.max(0, ...blends.map(b => b[1]));
const sp = await page.evaluate(() => window.SK.player.speed);
check('blended clips in step', blends.length > 0 && worst < 0.02, blends.length + ' blended samples, worst gap ' + worst + ' of a step (speed now ' + sp.toFixed(1) + ')');
const jog = await page.evaluate(() => { const J = window.SK.crowd.J.clips; return [J.jog.foot, J.run.foot]; });
console.log('      left foot planted at: jog ' + jog[0] + ', run ' + jog[1]);
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
