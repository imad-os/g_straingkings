// 0.16.33: the view from the driver's seat (C3 and a hatch): the dashboard, the dials, the wheel and his hands turning, the glass clear, the head turned, his body not drawn in a car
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
const { page, ctx } = await open('dev&fresh&nostory&gfx=' + (process.env.GFX || 2) + '&res=' + (process.env.RES || 5) + '&tod=' + (process.env.TOD || 0) + '&weather=clear&nosound');
await page.waitForTimeout(3000);
await page.waitForFunction(() => !window.SK.LOAD || !window.SK.LOAD.on, null, { polling: 1000, timeout: 120000 }).catch(() => {});
for (const [st, name] of [['c3', 'c3'], ['hatch', 'hatch'], ['suv', 'suv']]) {
    const r = await page.evaluate((st) => { const K = window.SK; const x = K.drive.on ? K.drive.veh.px : K.player.x, z = K.drive.on ? K.drive.veh.pz : K.player.z, h = K.drive.on ? K.drive.veh.yaw() : K.player.h; K.driveIn(x, z, h, st, st === 'c3' ? [0.93, 0.93, 0.92, 0] : K.PAINTS[1]); K.drive.view = 3; K.COCK.dev = true; K.COCK.yaw = 0; K.COCK.pitch = 0; return K.drive.style; }, st);
    await page.waitForTimeout(2500);
    const on = await page.evaluate(() => window.SK.cockpitOn());
    check(name + ': in the driver\'s seat', on && r === st, 'cockpit ' + on + ' style ' + r);
    await shot(page, name + '-ahead.png');
    if (st === 'c3') {
        await page.keyboard.down('ArrowUp'); await page.waitForTimeout(3000); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(1200);
        await page.evaluate(() => window.SK.hold(true)); await page.waitForTimeout(800); await shot(page, name + '-steer.png');
        await page.evaluate(() => window.SK.hold(false)); await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowUp');
        await page.evaluate(() => { window.SK.COCK.yaw = -1.4; }); await page.waitForTimeout(1500); await shot(page, name + '-right.png');
        await page.evaluate(() => { window.SK.COCK.yaw = 1.4; }); await page.waitForTimeout(1500); await shot(page, name + '-left.png');
        const hid = await page.evaluate(() => { const K = window.SK; K.drive.view = 0; return true; });
        await page.waitForTimeout(1500);
        const hc = await page.evaluate(() => window.SK.player.P.hideCam);
        check('his body not drawn in the car (third person)', hc === true, hc);
        await shot(page, name + '-outside.png');
    }
}
check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed', ((Date.now() - T0) / 1000).toFixed(0) + ' s');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
