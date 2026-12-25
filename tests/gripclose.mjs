// Weapons in the hand, up close (0.16.19, owner: "the weapon is clearing off its place in the hand; render every weapon and
// check how it looks"): each weapon held, and the guns aimed (ZL), the world held still and the camera ~0.6 m from his right
// hand from three sides (his right, in front, from above). The weapon is fixed to the curled hand's grip point by construction
// (src/world/weapons.js gripPose); checks that the support hand of a gun raised reaches its place (SK.supportGap, under 3 cm).
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/gripclose.mjs <out folder>   (W=2,6 only some weapons)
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(20) + ' ' + (info || '')); if (!ok) fails++; }
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&story=1&arms&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(480, 270).catch(() => {});
await page.waitForTimeout(2000);
const press = (i, on) => page.evaluate(([i, on]) => window.__press(i, on), [i, on]);
const NAMES = ['', 'bat', 'pistol', 'smg', 'knife', 'shotgun', 'rifle', 'molotov'];
// the camera ~0.6 m from the grip: k 0 his right side, 1 in front, 2 from above
async function shots(w, tag) {
    for (let k = 0; k < 3; k++) {
        await page.evaluate((k) => {
            const K = window.SK, p = K.player, g = K.gripAt(); K.hold(true);
            const h = p.h, sx = Math.sin(h), cz = Math.cos(h), rx = -cz, rz = sx;   // ahead (sx, cz), his right (-cz, sx)
            const d = k === 0 ? [rx * 0.6 + sx * 0.1, 0.1, rz * 0.6 + cz * 0.1] : k === 1 ? [sx * 0.65 + rx * 0.15, 0.12, cz * 0.65 + rz * 0.15] : [rx * 0.12 + sx * 0.05, 0.62, rz * 0.12 + cz * 0.05];
            K.eye[0] = g[0] + d[0]; K.eye[1] = g[1] + d[1]; K.eye[2] = g[2] + d[2]; K.look[0] = g[0]; K.look[1] = g[1]; K.look[2] = g[2];
        }, k);
        await page.waitForTimeout(900);
        await page.screenshot({ path: path.join(OUT, 'close-' + w + '-' + NAMES[w] + '-' + tag + '-' + ['side', 'front', 'top'][k] + '.png'), timeout: 120000 });
    }
    await page.evaluate(() => window.SK.hold(false));
}
for (const w of (process.env.W || '4,1,7,2,3,5,6').split(',').map(Number)) {
    await page.evaluate((w) => { const K = window.SK; K.world.noTraffic = true; K.arms.have[w] = true; K.arms.cur = w; K.arms.ammo[w] = 60; K.arms.mag[w] = 10; }, w);
    await page.waitForTimeout(2500);
    const g = await page.evaluate(() => window.SK.gripAt());
    check(NAMES[w] + ' held', g.every(Number.isFinite), 'in the hand at ' + g.map(v => v.toFixed(2)).join(', '));
    await shots(w, 'hold');
    if (w === 2 || w === 3 || w === 5 || w === 6) {
        await press(6, true); await page.waitForTimeout(2500);
        const sup = await page.evaluate(() => window.SK.supportGap());
        check(NAMES[w] + ' aimed', sup < 0.03, 'support hand off its place by ' + (sup * 100).toFixed(1) + ' cm');
        await shots(w, 'aim');
        await press(6, false); await page.waitForTimeout(1200);
    }
}
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
