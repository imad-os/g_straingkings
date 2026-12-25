// 0.14.5 (owner: "at 4 stars weird shaped lights, maybe the helicopter: smooth its edges, make it realistic"): the
// helicopter's searchlight at night and by day: a soft pool laid on the ground (pavements, slopes) and a faint cone at night.
// Pictures from the street and from above; must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/heli.mjs <out folder>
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

for (const [tag, min] of (process.env.ONLY === 'night' ? [['night', 23 * 60]] : [['night', 23 * 60], ['day', 12 * 60]])) {
    const { page, ctx } = await open('en-US', '&tod=' + (tag === 'night' ? 2 : 0), false);
    await page.evaluate(() => { const K = window.SK, P = K.world.tour.path, a = P[6], b = P[9]; K.world.noTraffic = true; K.walkTo(a[0], a[2], Math.atan2(b[0] - a[0], b[2] - a[2])); });
    await page.waitForFunction(() => window.SK.LOAD.on, null, { polling: 200, timeout: 4000 }).catch(() => {}); await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.evaluate((min) => { const K = window.SK; K.setClock(min); K.setWanted(4); K.player.hp = 9999; }, min);
    const ok = await page.waitForFunction(() => { const H = window.SK.heli, p = window.SK.player; return H.on && Math.hypot(H.lx - p.x, H.lz - p.z) < 8 && Math.hypot(H.x - p.x, H.z - p.z) < 90; }, null, { polling: 500, timeout: 180000 }).then(() => true).catch(() => false);
    await page.evaluate(() => { const K = window.SK; for (const a of K.agents.list) { a.on = false; a.P.on = false; } K.hold(true); });
    await page.waitForTimeout(1500);
    const st = await page.evaluate(() => { const S = window.SK.fx.spot; return { on: S.on, k: +S.k.toFixed(2), kc: +S.kc.toFixed(3), r: S.r, night: window.SK.fx.night, lx: Math.round(window.SK.heli.lx - window.SK.player.x) }; });
    await shot(page, tag + '-1-street');
    await page.evaluate(() => { const K = window.SK, p = K.player; p.camYaw += 2.2; p.camPitch = 0.55; });
    await page.waitForTimeout(1200); await shot(page, tag + '-2-turned');
    check(tag + ': the searchlight', ok && st.on && st.k > 0, JSON.stringify(st));
    await page.evaluate(() => window.SK.hold(false));
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
