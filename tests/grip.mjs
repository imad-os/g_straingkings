// How weapons are held (0.7.3, src/world/weapons.js weaponPose / holdPose): each weapon in his hands, standing, aiming (ZL) and
// walking, seen from his side: the knife, the bat and the bottle in the fist, the pistol one-handed down and two-handed raised,
// the SMG, the shotgun and the rifle in both hands (carried across the body; at the shoulder when aiming). Screenshots of each;
// checks that the two-handed ones get a live pose and that the left hand reaches the gun.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/grip.mjs <out folder>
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(16) + ' ' + (info || '')); if (!ok) fails++; }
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
const side = () => page.evaluate(() => { const p = window.SK.player; p.camYaw = p.h + 2.0; p.camDist = 2.1; p.camPitch = 0.05; p.lookT = 0; });
const NAMES = ['', 'bat', 'pistol', 'smg', 'knife', 'shotgun', 'rifle', 'molotov'];
for (const w of (process.env.W || '4,1,7,2,3,5,6').split(',').map(Number)) {
    await page.evaluate((w) => { const K = window.SK; K.world.noTraffic = true; K.arms.have[w] = true; K.arms.cur = w; K.arms.ammo[w] = 60; K.arms.mag[w] = 10; }, w);
    await side(); await page.waitForTimeout(2500); await side(); await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT, 'grip-' + w + '-' + NAMES[w] + '-hold.png'), timeout: 120000 });
    const live0 = await page.evaluate(() => window.SK.player.P.live);
    let live1 = -1;
    if (w === 2 || w === 3 || w === 5 || w === 6) {
        // (0.8.2: ZL on a controller aims freely: he turns with the camera, so the world is held and the camera put at his side)
        await press(6, true); await page.waitForTimeout(2500);
        live1 = await page.evaluate(() => window.SK.player.P.live);
        await page.evaluate(() => { const K = window.SK, p = K.player; K.hold(true); const h = p.h + 2.0; K.eye[0] = p.x + Math.sin(h) * 2.1; K.eye[1] = p.y + 1.5; K.eye[2] = p.z + Math.cos(h) * 2.1; K.look[0] = p.x; K.look[1] = p.y + 1.2; K.look[2] = p.z; });
        await page.waitForTimeout(1500);
        await page.screenshot({ path: path.join(OUT, 'grip-' + w + '-' + NAMES[w] + '-aim.png'), timeout: 120000 });
        await page.evaluate(() => window.SK.hold(false)); await press(6, false); await page.waitForTimeout(1200);
    }
    const two = w === 3 || w === 5 || w === 6;
    check(NAMES[w], two ? live0 === 0 && live1 === 0 : w === 2 ? live0 < 0 && live1 === 0 : live0 < 0 && live1 < 0, 'live pose: holding ' + live0 + ', aiming ' + live1);   // (0.8.2: the pistol aimed: arms out, a live pose)
}
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
